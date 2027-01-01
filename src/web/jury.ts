import { hexToBytes } from 'viem';
import { observeJury as readJury, JuryReadError } from '../jury.js';
import { encodeFunctionData, parseAbiItem, type ContractFunctionArgs } from 'viem';
import { classicAbi } from '../kleros-abis.js';
import type { ChainClient } from '../onehive/clients/chain.js';
import type { HexAddress } from '../onehive/schemas.js';
import { QueryFailure, type Kind, type Profile } from './profile.js';

export const evidenceEvent = parseAbiItem('event EvidenceSubmitted(uint256 indexed disputeId, address indexed submitter, bytes evidence)');
type EvidenceLog = { args: { submitter: HexAddress; evidence: `0x${string}` }; transactionHash: `0x${string}`; blockNumber?: bigint | null };
export type JuryDeps = {
  evidence: (adapter: HexAddress, dispute: bigint, fromBlock: bigint, toBlock: bigint) => Promise<EvidenceLog[]>;
  indexedEvidence?: (adapter: HexAddress, dispute: bigint, fromBlock: bigint, toBlock: bigint) => Promise<EvidenceLog[] | null>;
  simulateBallot: (kit: HexAddress, account: HexAddress, args: ContractFunctionArgs<typeof classicAbi, 'nonpayable', 'castVote'>, block: bigint) => Promise<void>;
};
export type JuryRequest = { kind: Kind; id: string; account: HexAddress };
export type Ballot = JuryRequest & { roundId: string; voteIds: string[]; choice: 'refuse' | 'challenger' | 'submitter'; justification: string };
const choices = { refuse: 0n, challenger: 1n, submitter: 2n };

function decodeEvidence(hex: `0x${string}`) {
  if (hex.length > 4098) return '[Evidence reference exceeds display limit]';
  try { return new TextDecoder('utf-8', { fatal: true }).decode(hexToBytes(hex as `0x${string}`)); }
  catch { return hex; }
}

export async function readPartyEvidence(p: Profile, deps: JuryDeps, adapter: HexAddress, dispute: bigint, block: bigint) {
  const result: { status: 'not-configured' | 'unavailable' | 'complete'; items: { submitter: HexAddress; uri: string; transactionHash: string; block: string | null }[] } =
    { status: 'not-configured', items: [] };
  if (p.evidenceFromBlock === undefined) return result;
  result.status = 'unavailable';
  const first = BigInt(p.evidenceFromBlock);
  if (first > block) return result;
  if (deps.indexedEvidence) {
    try {
      const indexed = await deps.indexedEvidence(adapter, dispute, first, block);
      if (indexed !== null) {
        if (indexed.length > 100) return result;
        for (const log of indexed) result.items.push({ submitter: log.args.submitter, uri: decodeEvidence(log.args.evidence), transactionHash: log.transactionHash, block: log.blockNumber?.toString() ?? null });
        result.status = 'complete';
        return result;
      }
    } catch { result.items = []; }
  }
  // shortcut: bounded RPC scan for recent deployments; use an index for older deployments.
  if (block - first >= 10_000n) return result;
  try {
    for (let start = first; start <= block; start += 2_000n) {
      const end = start + 1_999n;
      const logs = await deps.evidence(adapter, dispute, start, end < block ? end : block);
      if (result.items.length + logs.length > 100) throw new Error();
      for (const log of logs) result.items.push({ submitter: log.args.submitter, uri: decodeEvidence(log.args.evidence), transactionHash: log.transactionHash, block: log.blockNumber?.toString() ?? null });
    }
    result.status = 'complete';
  } catch { result.items = []; }
  return result;
}

export async function observeJury(p: Profile, client: ChainClient, link: Parameters<typeof readJury>[2], account: HexAddress) {
  try { return await readJury(p, client, link, account); }
  catch (error) { if (error instanceof JuryReadError) throw new QueryFailure('unavailable'); throw error; }
}

export async function previewBallot(input: Ballot, view: Awaited<ReturnType<typeof observeJury>>, deps: JuryDeps, block: bigint, chainId: Profile['chainId']) {
  const { jury, kit, coreId } = view;
  if (!jury.canPreview || jury.roundId !== input.roundId ||
      input.voteIds.some(id => !jury.seats.some(seat => seat.voteId === id && !seat.voted))) throw new QueryFailure('jury-not-ready');
  const args = [coreId, input.voteIds.map(BigInt), choices[input.choice], 0n, input.justification] as const;
  const data = encodeFunctionData({ abi: classicAbi, functionName: 'castVote', args });
  try {
    await deps.simulateBallot(kit, input.account, args, block);
  } catch { throw new QueryFailure('simulation'); }
  return { coreId: String(coreId), simulation: 'success', method: 'castVote', from: input.account, to: kit, gas: null, block: String(block), roundId: jury.roundId, tx: { chainId, from: input.account, to: kit, data, value: '0' } };
}
