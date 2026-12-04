import { z } from 'zod';
import { type PublicClient, isAddress, zeroAddress, parseAbiItem, toEventSelector, decodeEventLog } from 'viem';
import { assertReviewedForkSource } from './deployments.js';
import { adapterAbi, coreAbi } from './kleros-abis.js';

const integer = z.number().int().nonnegative().safe();
const hash = z.string().regex(/^0x[0-9a-fA-F]{64}$/);
const address = z.string().refine(v => isAddress(v) && v.toLowerCase() !== zeroAddress, 'expected a nonzero address');
const contracts = z.object({ Kernel: address, ConvictionVoting: address, DecisionVoting: address, Agreement: address,
  KlerosAgreementAdapter: address, KlerosCore: address, DisputeKit: address, OptimisticIdentityRegistry: address,
  IdentityRegistryEligibility: address, DemoHoney: address });
const fullSchema = z.object({ schemaVersion: z.literal(1), kind: z.enum(['loader-fixture', 'local-fork']), chainId: integer,
  rpcUrl: z.string().url(), sourceFork: z.object({ chainId: integer, blockNumber: integer, blockHash: hash }),
  seedCheckpoint: z.object({ blockNumber: integer, blockHash: hash, timestamp: integer }), contracts,
  court: z.object({ keeperCourtId: integer, adapterFromBlock: integer }),
  seed: z.object({ convictionProposalIds: z.array(integer), decisionVoteIds: z.array(integer), linkedCase: z.object({ proposalId: integer,
    agreementActionId: integer, challengeId: integer, coreDisputeId: integer }), identityApplicationIds: z.array(integer) }),
  actors: z.object({ proposer: address, challenger: address, verifiedKeeper: address, pendingApplicant: address }) });
const checkpointSchema = fullSchema.extend({
  kind: z.literal('fork-read-checkpoint'),
  contracts: contracts.omit({ OptimisticIdentityRegistry: true, IdentityRegistryEligibility: true, DemoHoney: true }).extend({ ForkHoney: address }),
  seed: fullSchema.shape.seed.omit({ identityApplicationIds: true }),
  actors: fullSchema.shape.actors.pick({ proposer: true, challenger: true }),
  adapterEvent: z.object({ transactionHash: hash, blockHash: hash, logIndex: integer }),
});
const schema = z.union([fullSchema, checkpointSchema]);
export type FullManifest = z.infer<typeof fullSchema>;
export type Manifest = z.infer<typeof schema>;
export function parseManifest(value: unknown): Manifest {
  const result = (typeof value === 'object' && value !== null && (value as {kind?: unknown}).kind === 'fork-read-checkpoint' ? checkpointSchema : fullSchema).safeParse(value);
  if (!result.success) throw new Error(`Invalid manifest: ${result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
  return result.data;
}
export type ForkClient = {
  chainId(): Promise<number>;
  blockHash(block: bigint): Promise<string | null>;
  code(address: `0x${string}`, block: bigint): Promise<string | undefined>;
  event?(adapter: `0x${string}`, event: { transactionHash: string; blockHash: string; logIndex: number }, from: bigint, to: bigint, coreId: bigint): Promise<boolean>;
  kit(core: `0x${string}`, dispute: bigint, block: bigint): Promise<string | undefined>;
};
const disputeCreated = parseAbiItem('event DisputeCreated(uint256 indexed disputeId, uint256 indexed coreId, bytes metadata)');
type EventLog = { address: string; transactionHash: string | null; blockHash: string | null; logIndex: number | null; topics: readonly string[]; data: string };
export function matchesAdapterEvent(log: EventLog, adapter: string, event: { transactionHash: string; blockHash: string; logIndex: number }, disputeId: bigint, coreId: bigint): boolean {
  if (log.topics[0] !== toEventSelector(disputeCreated) || log.address.toLowerCase() !== adapter.toLowerCase() ||
      log.transactionHash?.toLowerCase() !== event.transactionHash.toLowerCase() || log.blockHash?.toLowerCase() !== event.blockHash.toLowerCase() || log.logIndex !== event.logIndex) return false;
  try {
    const decoded = decodeEventLog({ abi: [disputeCreated], topics: log.topics as [`0x${string}`, ...`0x${string}`[]], data: log.data as `0x${string}` });
    return decoded.args.disputeId === disputeId && decoded.args.coreId === coreId;
  } catch { return false; }
}
export function forkReader(client: PublicClient): ForkClient {
  return {
    chainId: () => client.getChainId(),
    blockHash: async blockNumber => (await client.getBlock({ blockNumber })).hash,
    code: (address, blockNumber) => client.getCode({ address, blockNumber }),
    async event(adapter, event, fromBlock, toBlock, coreId) {
      const disputeId = await client.readContract({ address: adapter, abi: adapterAbi, functionName: 'agreementDisputeByCore', args: [coreId], blockNumber: toBlock });
      const [mappedCore, , exists] = await client.readContract({ address: adapter, abi: adapterAbi, functionName: 'disputes', args: [disputeId], blockNumber: toBlock });
      if (!exists || mappedCore !== coreId) throw new Error('fork-read-checkpoint adapter case mapping mismatch');
      const receipt = await client.getTransactionReceipt({ hash: event.transactionHash as `0x${string}` });
      const match = (log: EventLog) => matchesAdapterEvent(log, adapter, event, disputeId, coreId);
      const logs = await client.getLogs({ address: adapter, event: disputeCreated, fromBlock, toBlock });
      return receipt.blockHash.toLowerCase() === event.blockHash.toLowerCase() && receipt.logs.some(match) && logs.some(match);
    },
    async kit(address, disputeId, blockNumber) {
      const rounds = await client.readContract({ address, abi: coreAbi, functionName: 'getNumberOfRounds', args: [disputeId], blockNumber });
      if (!rounds) return undefined;
      const round = await client.readContract({ address, abi: coreAbi, functionName: 'getRoundInfo', args: [disputeId, rounds - 1n], blockNumber });
      return client.readContract({ address, abi: coreAbi, functionName: 'disputeKits', args: [round.disputeKitID], blockNumber });
    }
  };
}
export async function validateFork(m: Manifest, makeClient: (url: string) => ForkClient): Promise<{ appealKit?: string; warnings: string[] }> {
  if (m.kind === 'loader-fixture') throw new Error('loader-fixture cannot bind to an RPC');
  if (m.kind === 'local-fork') {
    if (m.sourceFork.chainId !== 100) throw new Error('local-fork source chain ID must be 100');
    assertReviewedForkSource({ blockNumber: BigInt(m.sourceFork.blockNumber), blockHash: m.sourceFork.blockHash as `0x${string}` });
  }
  const url = new URL(m.rpcUrl);
  if (!['http:', 'https:'].includes(url.protocol) || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.username || url.password)
    throw new Error('local-fork rpcUrl must be a loopback HTTP(S) URL');
  const client = makeClient(m.rpcUrl);
  if (await client.chainId() !== m.chainId) throw new Error('local-fork chain ID mismatch');
  const blockNumber = BigInt(m.seedCheckpoint.blockNumber);
  const hash = await client.blockHash(blockNumber);
  if (hash?.toLowerCase() !== m.seedCheckpoint.blockHash.toLowerCase()) throw new Error('local-fork seed checkpoint hash mismatch');
  for (const [name, value] of Object.entries(m.contracts)) {
    const code = await client.code(value as `0x${string}`, blockNumber);
    if (!code || code === '0x') throw new Error(`local-fork missing code at ${name}`);
  }
  if (m.kind === 'fork-read-checkpoint' && (!client.event || !await client.event(m.contracts.KlerosAgreementAdapter as `0x${string}`, m.adapterEvent, BigInt(m.court.adapterFromBlock), blockNumber, BigInt(m.seed.linkedCase.coreDisputeId))))
    throw new Error('fork-read-checkpoint adapter event missing or dispute IDs mismatch in receipt or range scan');
  const warnings: string[] = [];
  try {
    const kit = await client.kit(m.contracts.KlerosCore as `0x${string}`, BigInt(m.seed.linkedCase.coreDisputeId), blockNumber);
    if (kit?.toLowerCase() === m.contracts.DisputeKit.toLowerCase()) return { appealKit: m.contracts.DisputeKit, warnings };
  } catch { /* The optional kit cannot be established at the checkpoint. */ }
  warnings.push('DisputeKit is unverified for the linked case; appeal kit is disabled');
  return { warnings };
}
