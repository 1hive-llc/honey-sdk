import { identityRegistryAbi } from './identity-abis.js';
import { CELESTE, HONEYSWAP, ONEHIVE, TOKENS } from './addresses.js';
import { celesteCourtAbi } from './abis/celesteCourt.js';
import { isAddress, zeroAddress, parseAbi, keccak256, stringToHex, type Address, type Hex, type PublicClient } from 'viem';

export const LOCAL_FORK_SOURCE = { blockNumber: 49449952n, blockHash: '0x2d4f56656f3bc15867e74212bf823a0e597562107c48d95a6b1247babe1cd01f' as Hex } as const;

export const REVIEWED_FORK_SOURCES = [LOCAL_FORK_SOURCE, { blockNumber: 49504316n, blockHash: '0x6cfe566068c9a218a27b57defd4154bf036e57cfec849ecb519c25e8709e978a' as Hex }] as const;

export type DeploymentLabel = 'production' | 'test-dao' | 'local-fork' | 'test-dao-fork';
export type ProxyPin = { kernel: Address; appId: Hex; implementation: Address };
export type ContractPin = { address: Address; proxy?: ProxyPin; uupsImplementation?: Address };
export type Deployment = {
  label: DeploymentLabel;
  chainId: number;
  contracts: Readonly<Record<string, ContractPin>>;
  tokens?: Readonly<Record<string, Address>>;
  agreementArbitrators: readonly Address[];
  collateralSpender?: Address;
  agreementStakingFactory?: Address;
  checkpoint?: { blockNumber: bigint; blockHash: Hex };
  sourceCheckpoint?: { blockNumber: bigint; blockHash: Hex };
};

// These entries intentionally cannot authorize a transaction until provisioned.
export const incompleteDeployments = {
  production: { label: 'production', chainId: 100, contracts: {}, agreementArbitrators: [] },
  'test-dao': { label: 'test-dao', chainId: 100, contracts: {}, agreementArbitrators: [] }
} as const satisfies Record<string, Deployment>;

const validAddress = (address: string) => isAddress(address) && address.toLowerCase() !== zeroAddress;
const hashPattern = /^0x[0-9a-fA-F]{64}$/;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function assertReviewedForkSource(source: { blockNumber: bigint; blockHash: Hex }): void {
  if (!REVIEWED_FORK_SOURCES.some(pin => pin.blockNumber === source.blockNumber && same(pin.blockHash, source.blockHash))) throw new Error(`Unreviewed fork source pin ${source.blockNumber} ${source.blockHash}. Expected a reviewed { blockNumber, blockHash } pair.`);
}

/** Validates deployment data supplied by the operator; this does not establish its provenance. */
export function validateDeployment(deployment: Deployment): void {
  if (!['production', 'test-dao', 'local-fork', 'test-dao-fork'].includes(deployment.label) || !Number.isSafeInteger(deployment.chainId) || deployment.chainId <= 0) throw new Error('Invalid deployment label or chain ID.');
  if (deployment.label === 'local-fork') {
    if (deployment.chainId !== 31337 || !deployment.checkpoint || !deployment.sourceCheckpoint || deployment.checkpoint.blockNumber < deployment.sourceCheckpoint.blockNumber || !hashPattern.test(deployment.checkpoint.blockHash)) throw new Error('Local fork requires chain 31337 and a checkpoint.');
    assertReviewedForkSource(deployment.sourceCheckpoint);
  }
  if (!Object.keys(deployment.contracts).length || !deployment.agreementArbitrators.length) throw new Error('Deployment address list is incomplete.');
  if (deployment.label === 'test-dao' && (deployment.chainId !== 100 || !deployment.checkpoint || deployment.checkpoint.blockNumber < 0n || !hashPattern.test(deployment.checkpoint.blockHash))) throw new Error('Test DAO requires chain 100 and a source checkpoint.');
  // Read-only loopback fork of a test DAO: checkpoint is the operator's fork pin, sourceCheckpoint the manifest source block.
  // Hash equality only shows the node serves those blocks; it does not establish who deployed the contracts.
  if (deployment.label === 'test-dao-fork' && (deployment.chainId !== 31337 || !deployment.checkpoint || !deployment.sourceCheckpoint || deployment.checkpoint.blockNumber < deployment.sourceCheckpoint.blockNumber || !hashPattern.test(deployment.checkpoint.blockHash) || !hashPattern.test(deployment.sourceCheckpoint.blockHash))) throw new Error('Test DAO fork requires chain 31337, a fork pin and the manifest source block.');
  if (deployment.label === 'test-dao' || deployment.label === 'test-dao-fork') {
    const production = [ONEHIVE.DAO_KERNEL, ONEHIVE.CONVICTION_VOTING, ONEHIVE.DISPUTABLE_VOTING, ONEHIVE.AGREEMENT, TOKENS.HNY];
    const pinned = [...Object.values(deployment.contracts).flatMap(pin => [pin.address, ...(pin.proxy ? [pin.proxy.kernel] : [])]), ...Object.values(deployment.tokens ?? {}).filter(address => same(address, TOKENS.HNY))];
    if (pinned.some(address => production.some(p => same(address, p)))) throw new Error('Production contract cannot be bound as test-dao.');
  }
  const allowedNames = ['DecisionVoting', 'ConvictionVoting', 'Agreement', 'Honey', 'Collateral', 'DisputeKit', 'KeeperRegistry', 'KeeperCore', 'IdentityRegistry', 'IdentityStakeRegistry', 'IdentityArbitrator', 'AgreementStaking', 'SwapRouter', 'LegacyKeeperRegistry', 'LegacyDisputes', 'LegacyVoting', 'LegacyDisputeManager'];
  const addresses = new Set<string>();
  for (const [name, pin] of Object.entries(deployment.contracts)) {
    if (!allowedNames.includes(name) || !validAddress(pin.address)) throw new Error(`Invalid deployment contract ${name}.`);
    if (addresses.has(pin.address.toLowerCase())) throw new Error('Duplicate deployment target.');
    addresses.add(pin.address.toLowerCase());
    if (['DecisionVoting', 'ConvictionVoting', 'Agreement'].includes(name) && !pin.proxy) throw new Error(`Missing proxy pin for ${name}.`);
    if (['KeeperCore', 'DisputeKit'].includes(name) && (!pin.uupsImplementation || !validAddress(pin.uupsImplementation))) throw new Error(`Missing UUPS implementation pin for ${name}.`);
    if (pin.uupsImplementation && !validAddress(pin.uupsImplementation)) throw new Error(`Invalid UUPS implementation pin for ${name}.`);
    if (pin.proxy && (!validAddress(pin.proxy.kernel) || !validAddress(pin.proxy.implementation) || !hashPattern.test(pin.proxy.appId))) throw new Error(`Invalid proxy pin for ${name}.`);
  }
  if (!deployment.collateralSpender || !validAddress(deployment.collateralSpender) || !Object.values(deployment.contracts).some(pin => same(pin.address, deployment.collateralSpender!))) throw new Error('Pinned collateral spender is missing from the deployment.');
  if (deployment.agreementArbitrators.some(a => !validAddress(a))) throw new Error('Invalid Agreement arbitrator.');
  if (deployment.tokens && Object.values(deployment.tokens).some(a => !validAddress(a))) throw new Error('Invalid deployment token address.');
}

export type DeploymentReader = {
  getChainId(): Promise<number>;
  getBlockHash(blockNumber: bigint): Promise<Hex | null>;
  getProxyKernel(proxy: Address, blockNumber: bigint): Promise<Address>;
  getProxyAppId(proxy: Address, blockNumber: bigint): Promise<Hex>;
  getApp(kernel: Address, appId: Hex, blockNumber: bigint): Promise<Address>;
  getUupsImplementation(proxy: Address, blockNumber: bigint): Promise<Address>;
  getLegacyModule?(kind: 'voting' | 'disputeManager', blockNumber: bigint): Promise<Address>;
};

/** Verifies the checkpoint and the target's proxy pin at the same block as the transaction check. */
export async function verifyDeployment(deployment: Deployment, target: Address, blockNumber: bigint, reader: DeploymentReader): Promise<string> {
  validateDeployment(deployment);
  if (await reader.getChainId() !== deployment.chainId) throw new Error('Deployment chain ID mismatch.');
  if (deployment.checkpoint) {
    if (blockNumber < deployment.checkpoint.blockNumber) throw new Error(deployment.label === 'test-dao' ? 'Block precedes test-dao source block.' : 'Block precedes local fork checkpoint.');
    const hash = await reader.getBlockHash(deployment.checkpoint.blockNumber);
    if (!hash || !same(hash, deployment.checkpoint.blockHash)) throw new Error(deployment.label === 'test-dao' ? 'Test DAO source block hash mismatch.' : 'Local fork checkpoint hash mismatch.');
  }
  if (deployment.sourceCheckpoint) {
    const hash = await reader.getBlockHash(deployment.sourceCheckpoint.blockNumber);
    if (!hash || !same(hash, deployment.sourceCheckpoint.blockHash)) throw new Error('Local fork source checkpoint hash mismatch.');
  }
  const entry = Object.entries(deployment.contracts).find(([, pin]) => same(pin.address, target));
  if (!entry && Object.values(deployment.tokens ?? {}).some(address => same(address, target))) return 'SwapToken';
  if (!entry) throw new Error('Target is not in the deployment address list.');
  const [name, pin] = entry;
  if (name === 'LegacyVoting' || name === 'LegacyDisputeManager') {
    if (!reader.getLegacyModule || !same(await reader.getLegacyModule(name === 'LegacyVoting' ? 'voting' : 'disputeManager', blockNumber), pin.address)) throw new Error(`Legacy module binding mismatch for ${name}.`);
  }
  if (pin.proxy) {
    const [kernel, appId] = await Promise.all([reader.getProxyKernel(pin.address, blockNumber), reader.getProxyAppId(pin.address, blockNumber)]);
    if (!same(kernel, pin.proxy.kernel) || !same(appId, pin.proxy.appId)) throw new Error(`Proxy binding mismatch for ${name}.`);
    const implementation = await reader.getApp(pin.proxy.kernel, pin.proxy.appId, blockNumber);
    if (!same(implementation, pin.proxy.implementation)) throw new Error(`Proxy implementation mismatch for ${name}.`);
  }
  if (pin.uupsImplementation && !same(await reader.getUupsImplementation(pin.address, blockNumber), pin.uupsImplementation)) throw new Error(`Proxy implementation mismatch for ${name}.`);
  return name;
}

const proxyAbi = parseAbi(['function kernel() view returns (address)', 'function appId() view returns (bytes32)']);
const kernelAbi = parseAbi(['function getApp(bytes32 namespace, bytes32 appId) view returns (address)']);
const appBasesNamespace = keccak256(stringToHex('base'));

/** Adapt a viem client connected to the same RPC used for simulation. */
export function deploymentReader(client: PublicClient): DeploymentReader {
  return {
    getChainId: () => client.getChainId(),
    getBlockHash: async blockNumber => (await client.getBlock({ blockNumber })).hash,
    getProxyKernel: (address, blockNumber) => client.readContract({ address, abi: proxyAbi, functionName: 'kernel', blockNumber }),
    getProxyAppId: (address, blockNumber) => client.readContract({ address, abi: proxyAbi, functionName: 'appId', blockNumber }),
    getApp: (address, appId, blockNumber) => client.readContract({ address, abi: kernelAbi, functionName: 'getApp', args: [appBasesNamespace, appId], blockNumber }),
    getLegacyModule: (kind, blockNumber) => client.readContract({ address: CELESTE.COURT, abi: celesteCourtAbi, functionName: kind === 'voting' ? 'getVoting' : 'getDisputeManager', blockNumber }),
    async getUupsImplementation(address, blockNumber) {
      const slot = await client.getStorageAt({ address, slot: '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc', blockNumber });
      if (!slot || !/^0x0{24}[0-9a-f]{40}$/i.test(slot)) throw new Error('UUPS implementation slot is unavailable.');
      const implementation = `0x${slot.slice(-40)}` as Address;
      if (!validAddress(implementation)) throw new Error('UUPS implementation is missing.');
      return implementation;
    }
  };
}

/** Pins the legacy app bases used by the seeded local runtime at its source checkpoint. */
export function localForkDeployment(input: { contracts: { Kernel: Address; DecisionVoting: Address; ConvictionVoting: Address; Agreement: Address; DemoHoney: Address; DisputeKit: Address; KlerosCore: Address; KlerosAgreementAdapter: Address; OptimisticIdentityRegistry: Address }; checkpoint: { blockNumber: bigint; blockHash: Hex }; sourceCheckpoint: { blockNumber: bigint; blockHash: Hex }; uups: { KeeperCore: Address; DisputeKit: Address }; identity: { stakeRegistry: Address; arbitrator: Address }; legacyModules?: { voting: Address; disputeManager: Address }; agreementStaking?: Address }): Deployment {
  const { contracts: c, checkpoint } = input;
  const contracts = {
    DecisionVoting: { address: c.DecisionVoting, proxy: { kernel: c.Kernel, appId: '0x705b5084c67966bb8e4640b28bab7a1e51e03d209d84e3a04d2a4f7415f93b34', implementation: '0x4fdc6f0684128f1234c4c053e7fe998324c1839a' } },
    ConvictionVoting: { address: c.ConvictionVoting, proxy: { kernel: c.Kernel, appId: '0xca60629a22f03bcad7738fee1a6f0c5863eb89463621b40566a6799b82cbe184', implementation: '0x4e18915179a846f90b0342f16e0b274090733ac7' } },
    Agreement: { address: c.Agreement, proxy: { kernel: c.Kernel, appId: '0x34c62f3aec3073826f39c2c35e9a1297d9dbf3cc77472283106f09eee9cf47bf', implementation: '0xe2b44f206f4ce313c6d3b85496a7f85194ec10fb' } },
    IdentityRegistry: { address: c.OptimisticIdentityRegistry }, IdentityStakeRegistry: { address: input.identity.stakeRegistry }, IdentityArbitrator: { address: input.identity.arbitrator },
    ...(input.agreementStaking ? { AgreementStaking: { address: input.agreementStaking } } : {}),
    Honey: { address: c.DemoHoney }, SwapRouter: { address: HONEYSWAP.ROUTER }, LegacyKeeperRegistry: { address: CELESTE.REGISTRY }, LegacyDisputes: { address: CELESTE.COURT }, ...(input.legacyModules ? { LegacyVoting: { address: input.legacyModules.voting }, LegacyDisputeManager: { address: input.legacyModules.disputeManager } } : {}), DisputeKit: { address: c.DisputeKit, uupsImplementation: input.uups.DisputeKit }, KeeperCore: { address: c.KlerosCore, uupsImplementation: input.uups.KeeperCore }
  } as const;
  const deployment: Deployment = { label: 'local-fork', chainId: 31337, checkpoint, sourceCheckpoint: input.sourceCheckpoint, contracts, tokens: { HNY: TOKENS.HNY, WXDAI: TOKENS.WXDAI }, collateralSpender: c.Agreement, agreementArbitrators: [c.KlerosAgreementAdapter] };
  validateDeployment(deployment);
  return deployment;
}

/** Resolve local proxy pins only at the validated seed checkpoint on the same RPC. */
export async function bindLocalForkDeployment(input: { contracts: { Kernel: Address; DecisionVoting: Address; ConvictionVoting: Address; Agreement: Address; DemoHoney: Address; DisputeKit: Address; KlerosCore: Address; KlerosAgreementAdapter: Address; OptimisticIdentityRegistry: Address }; checkpoint: { blockNumber: bigint; blockHash: Hex }; sourceCheckpoint: { blockNumber: bigint; blockHash: Hex }; includeLegacy?: boolean }, client: PublicClient): Promise<Deployment> {
  const reader = deploymentReader(client);
  assertReviewedForkSource(input.sourceCheckpoint);
  if (input.checkpoint.blockNumber < input.sourceCheckpoint.blockNumber) throw new Error('Local fork checkpoint precedes the source checkpoint.');
  if (await reader.getChainId() !== 31337) throw new Error('Local fork chain mismatch.');
  const [checkpointHash, sourceHash] = await Promise.all([reader.getBlockHash(input.checkpoint.blockNumber), reader.getBlockHash(input.sourceCheckpoint.blockNumber)]);
  if (!checkpointHash || !same(checkpointHash, input.checkpoint.blockHash) || !sourceHash || !same(sourceHash, input.sourceCheckpoint.blockHash)) throw new Error('Local fork checkpoint mismatch.');
  const [KeeperCore, DisputeKit] = await Promise.all([reader.getUupsImplementation(input.contracts.KlerosCore, input.checkpoint.blockNumber), reader.getUupsImplementation(input.contracts.DisputeKit, input.checkpoint.blockNumber)]);
  const [stakeRegistry, arbitrator] = await Promise.all([
    client.readContract({ address: input.contracts.OptimisticIdentityRegistry, abi: identityRegistryAbi, functionName: 'stakeRegistry', blockNumber: input.checkpoint.blockNumber }),
    client.readContract({ address: input.contracts.OptimisticIdentityRegistry, abi: identityRegistryAbi, functionName: 'arbitrator', blockNumber: input.checkpoint.blockNumber })
  ]);
  const legacyModules = input.includeLegacy === false ? undefined : await Promise.all([
    client.readContract({ address: CELESTE.COURT, abi: celesteCourtAbi, functionName: 'getVoting', blockNumber: input.sourceCheckpoint.blockNumber }),
    client.readContract({ address: CELESTE.COURT, abi: celesteCourtAbi, functionName: 'getDisputeManager', blockNumber: input.sourceCheckpoint.blockNumber })
  ]).then(([voting,disputeManager]) => ({voting,disputeManager}));
  const factoryAbi = parseAbi(['function stakingFactory() view returns (address)']);
  const instanceAbi = parseAbi(['function getInstance(address) view returns (address)']);
  let agreementStaking: Address | undefined;
  let agreementStakingFactory: Address | undefined;
  try {
    const factory = await client.readContract({address:input.contracts.Agreement,abi:factoryAbi,functionName:'stakingFactory',blockNumber:input.checkpoint.blockNumber});
    const instance = await client.readContract({address:factory,abi:instanceAbi,functionName:'getInstance',args:[input.contracts.DemoHoney],blockNumber:input.checkpoint.blockNumber});
    if (validAddress(factory) && validAddress(instance)) { agreementStaking = instance; agreementStakingFactory = factory; }
  } catch { /* A missing pool cannot authorize retrieval; other intents remain usable. */ }
  return { ...localForkDeployment({ ...input, uups: { KeeperCore, DisputeKit }, identity: { stakeRegistry, arbitrator }, ...(legacyModules ? {legacyModules} : {}), ...(agreementStaking ? {agreementStaking} : {}) }), ...(agreementStakingFactory ? {agreementStakingFactory} : {}) };
}
