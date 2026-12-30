import { createPublicClient, http, isAddress, parseAbi, zeroAddress, type Address, type Hex, type PublicClient } from 'viem';
import { z } from 'zod';
import { agreementAbi, agreementResolutionAbi } from './abis/agreement.js';
import { deploymentReader, validateDeployment, verifyDeployment, type Deployment, type DeploymentReader } from './deployments.js';

const address = z.string().refine(v => isAddress(v) && v.toLowerCase() !== zeroAddress, 'expected a nonzero address');
const hash = z.string().regex(/^0x[0-9a-fA-F]{64}$/);
const integer = z.number().int().nonnegative().safe();
const contract = z.object({ address, proxy: z.object({ kernel: address, appId: hash, implementation: address }).strict().optional(), uupsImplementation: address.optional() }).strict();
const schema = z.object({
  schemaVersion: z.literal(1), kind: z.literal('test-dao'), chainId: z.literal(100),
  sourceBlock: z.object({ blockNumber: integer, blockHash: hash }).strict(),
  contracts: z.record(z.string(), contract), tokens: z.record(z.string(), address),
  collateralSpender: address, agreementAdapter: address, agreementArbitrators: z.array(address).min(1), agreementStakingFactory: address.optional(),
  court: z.object({ keeperCourtId: integer, adapterFromBlock: integer }).strict(),
  discovery: z.object({ convictionProposalIds: z.array(integer), decisionVoteIds: z.array(integer) }).strict().optional()
}).strict();
export type TestDaoManifest = z.infer<typeof schema>;
export function parseTestDaoManifest(value: unknown): TestDaoManifest {
  if (typeof value === 'object' && value !== null && 'rpcUrl' in value) throw new Error('test-dao manifest must not contain rpcUrl; pass the RPC endpoint separately.');
  const result = schema.safeParse(value);
  if (!result.success) throw new Error(`Invalid test-dao manifest: ${result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
  return result.data;
}
export function testDaoDeployment(m: TestDaoManifest): Deployment {
  if (m.sourceBlock.blockNumber === 0 || m.court.keeperCourtId === 0 || m.court.adapterFromBlock > m.sourceBlock.blockNumber) throw new Error('test-dao source block and court configuration are invalid.');
  const deployment = { label: 'test-dao', chainId: 100, contracts: { ...m.contracts }, tokens: m.tokens,
    checkpoint: { blockNumber: BigInt(m.sourceBlock.blockNumber), blockHash: m.sourceBlock.blockHash },
    collateralSpender: m.collateralSpender, agreementArbitrators: m.agreementArbitrators } as Deployment;
  validateDeployment(deployment);
  for (const name of Object.keys(deployment.contracts)) if (name.startsWith('Legacy')) throw new Error(`test-dao does not support legacy contract ${name}.`);
  for (const name of ['DecisionVoting', 'ConvictionVoting', 'Agreement', 'Honey', 'DisputeKit', 'KeeperCore', 'IdentityRegistry', 'IdentityStakeRegistry', 'IdentityArbitrator'])
    if (!deployment.contracts[name]) throw new Error(`test-dao missing required contract ${name}.`);
  if (!Object.keys(m.tokens).length || !Object.values(m.tokens).some(a => a.toLowerCase() === deployment.contracts.Honey!.address.toLowerCase())) throw new Error('test-dao token list must include Honey.');
  const kernels = ['DecisionVoting', 'ConvictionVoting', 'Agreement'].map(name => deployment.contracts[name]!.proxy!.kernel.toLowerCase());
  if (new Set(kernels).size !== 1) throw new Error('test-dao proxy kernels must match.');
  if (!deployment.agreementArbitrators.some(a => a.toLowerCase() === m.agreementAdapter.toLowerCase())) throw new Error('test-dao Agreement adapter must be a listed arbitrator.');
  if (deployment.collateralSpender!.toLowerCase() !== deployment.contracts.Agreement!.address.toLowerCase()) throw new Error('test-dao collateral spender must be Agreement.');
  return deployment;
}
export type TestDaoReader = DeploymentReader & { code(address: Address, block: bigint): Promise<Hex | undefined>; currentAgreementArbitrator(address: Address, block: bigint): Promise<Address>; stakingFactory?(agreement: Address, block: bigint): Promise<Address>; stakingInstance?(factory: Address, token: Address, block: bigint): Promise<Address> };
export async function verifyTestDaoManifest(m: TestDaoManifest, reader: TestDaoReader, observedBlock?: bigint): Promise<Deployment> {
  const d = testDaoDeployment(m), source = BigInt(m.sourceBlock.blockNumber), block = observedBlock ?? source;
  if (await reader.getChainId() !== 100) throw new Error('test-dao chain ID mismatch.');
  const hash = await reader.getBlockHash(source);
  if (!hash || hash.toLowerCase() !== m.sourceBlock.blockHash.toLowerCase()) throw new Error('test-dao source block hash mismatch.');
  return verifyBoundTestDao(m, d, reader, block, source, hash);
}
async function verifyBoundTestDao(m: TestDaoManifest, d: Deployment, reader: TestDaoReader, block: bigint, source: bigint, hash: Hex): Promise<Deployment> {
  const addresses = [...Object.values(d.contracts).flatMap(p => [p.address, ...(p.proxy ? [p.proxy.kernel, p.proxy.implementation] : []), ...(p.uupsImplementation ? [p.uupsImplementation] : [])]), ...Object.values(d.tokens ?? {}), ...d.agreementArbitrators];
  const unique = [...new Set(addresses)];
  for (let i = 0; i < unique.length; i += 4) {
    await Promise.all(unique.slice(i,i+4).map(async address => {
      const code = await reader.code(address, block);
      if (!code || code === '0x') throw new Error(`test-dao missing code at ${address}.`);
    }));
  }
  const pins = Object.values(d.contracts);
  const pinnedReader = { ...reader, getChainId: async () => d.chainId, getBlockHash: (n: bigint) => n === source ? Promise.resolve(hash) : reader.getBlockHash(n) };
  for (let i = 0; i < pins.length; i += 4) {
    await Promise.all(pins.slice(i,i+4).map(pin => verifyDeployment(d, pin.address, block, pinnedReader)));
  }
  const arbitrator = await reader.currentAgreementArbitrator(d.contracts.Agreement!.address, block);
  if (!d.agreementArbitrators.some(a => a.toLowerCase() === arbitrator.toLowerCase())) throw new Error('test-dao Agreement arbitrator mismatch.');
  if (m.agreementStakingFactory) {
    const factory = m.agreementStakingFactory as Address;
    if (!reader.stakingFactory || !reader.stakingInstance || (await reader.stakingFactory(d.contracts.Agreement!.address, block)).toLowerCase() !== factory.toLowerCase()) throw new Error('test-dao Agreement staking factory mismatch.');
    const factoryCode = await reader.code(factory, block);
    if (!factoryCode || factoryCode === '0x') throw new Error('test-dao Agreement staking factory has no code.');
    const instance = await reader.stakingInstance(factory, d.contracts.Honey!.address, block);
    if (block !== source && !m.contracts.AgreementStaking) {
      const pinned = await reader.stakingInstance(factory, d.contracts.Honey!.address, source);
      if (pinned.toLowerCase() !== instance.toLowerCase()) throw new Error('test-dao Agreement staking instance changed.');
    }
    if (!isAddress(instance) || instance.toLowerCase() === zeroAddress) throw new Error('test-dao Agreement staking instance is unavailable.');
    const instanceCode = await reader.code(instance, block);
    if (!instanceCode || instanceCode === '0x') throw new Error('test-dao Agreement staking instance is unavailable.');
    if (d.contracts.AgreementStaking && d.contracts.AgreementStaking.address.toLowerCase() !== instance.toLowerCase()) throw new Error('test-dao Agreement staking instance mismatch.');
    d.contracts = {...d.contracts,AgreementStaking:{address:instance}};
    d.agreementStakingFactory = factory;
    validateDeployment(d);
  }
  return d;
}
const forkPinSchema = z.object({ blockNumber: integer, blockHash: hash }).strict();
export type TestDaoForkPin = z.infer<typeof forkPinSchema>;
export function parseTestDaoForkPin(value: unknown): TestDaoForkPin {
  const result = forkPinSchema.safeParse(value);
  if (!result.success) throw new Error('Invalid test-dao fork pin: expected { blockNumber, blockHash }.');
  return result.data;
}
/** Read-only view of an unchanged chain-100 test-dao manifest served by a loopback chain-31337 fork at an operator pin. */
export function testDaoForkDeployment(m: TestDaoManifest, pin: TestDaoForkPin): Deployment {
  const base = testDaoDeployment(m);
  if (pin.blockNumber < m.sourceBlock.blockNumber) throw new Error('test-dao fork pin precedes the manifest source block.');
  const deployment: Deployment = { ...base, label: 'test-dao-fork', chainId: 31337, checkpoint: { blockNumber: BigInt(pin.blockNumber), blockHash: pin.blockHash as Hex }, sourceCheckpoint: { blockNumber: BigInt(m.sourceBlock.blockNumber), blockHash: m.sourceBlock.blockHash as Hex } };
  validateDeployment(deployment);
  return deployment;
}
/** Hash checks prove the node serves the manifest source block and the fork pin; they are not a trust decision about the manifest or the node. */
export async function verifyTestDaoFork(m: TestDaoManifest, pin: TestDaoForkPin, reader: TestDaoReader, observedBlock?: bigint): Promise<Deployment> {
  const d = testDaoForkDeployment(m, pin), source = BigInt(m.sourceBlock.blockNumber), fork = BigInt(pin.blockNumber), block = observedBlock ?? fork;
  if (block < fork) throw new Error('Block precedes test-dao fork pin.');
  if (await reader.getChainId() !== 31337) throw new Error('test-dao fork chain ID mismatch.');
  const [hash, forkHash] = await Promise.all([reader.getBlockHash(source), reader.getBlockHash(fork)]);
  if (!hash || hash.toLowerCase() !== m.sourceBlock.blockHash.toLowerCase()) throw new Error('test-dao source block hash mismatch.');
  if (!forkHash || forkHash.toLowerCase() !== pin.blockHash.toLowerCase()) throw new Error('test-dao fork pin hash mismatch.');
  return verifyBoundTestDao(m, d, reader, block, source, hash);
}
export function testDaoReader(input: string | PublicClient): TestDaoReader {
  const client = typeof input === 'string' ? testDaoRpcClient(input) : input;
  const stakingAbi = parseAbi(['function stakingFactory() view returns (address)', 'function getInstance(address) view returns (address)']);
  return { ...deploymentReader(client), code: (address, blockNumber) => client.getCode({ address, blockNumber }), stakingFactory: (address, blockNumber) => client.readContract({address,abi:stakingAbi,functionName:'stakingFactory',blockNumber}), stakingInstance: (address, token, blockNumber) => client.readContract({address,abi:stakingAbi,functionName:'getInstance',args:[token],blockNumber}), async currentAgreementArbitrator(address, blockNumber) {
    const id = await client.readContract({ address, abi: agreementAbi, functionName: 'getCurrentSettingId', blockNumber });
    return (await client.readContract({ address, abi: agreementResolutionAbi, functionName: 'getSetting', args: [id], blockNumber }))[0];
  } };
}

function testDaoRpcClient(rpcUrl: string): PublicClient {
  let url: URL;
  try { url = new URL(rpcUrl); } catch { throw new Error('RPC endpoint must be HTTPS or loopback HTTP without credentials.'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || (url.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) throw new Error('RPC endpoint must be HTTPS or loopback HTTP without credentials.');
  return createPublicClient({ transport: http(rpcUrl, { retryCount: 0, fetchOptions: { redirect: 'error' } }) });
}
