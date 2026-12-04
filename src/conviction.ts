import { isAddress, zeroAddress } from 'viem';
import { erc20Abi } from './abis/erc20.js';
import { convictionVotingAbi } from './abis/convictionVoting.js';
type HexAddress = `0x${string}`;
type GovernanceGetProposalInput = { proposalId: string | number; chainId?: 100 | 10200 | 31337 };
type ReadClient = { getChainId(): Promise<number>; readContract<T = unknown>(request: { address: HexAddress; abi: readonly unknown[]; functionName: string; args?: unknown[]; blockNumber?: bigint }): Promise<T> };

export type ConvictionProposalState = {
  proposalId: string;
  reservedAbstain: boolean;
  open: boolean;
  executed: boolean;
  status: 'Active' | 'Paused' | 'Cancelled' | 'Executed' | `Unknown(${number})`;
  statusCode: number;
  requestedAmount: string;
  stableRequestAmount: boolean;
  beneficiary: HexAddress;
  stakedTokens: string;
  convictionLast: string;
  blockLast: string;
  agreementActionId: string;
  submitter: HexAddress;
  threshold: string;
};


function parseProposalId(proposalId: string | number): bigint {
  if (typeof proposalId === 'number') {
    if (!Number.isInteger(proposalId) || proposalId < 0) throw new Error('proposalId must be a non-negative integer.');
    return BigInt(proposalId);
  }
  if (!/^\d+$/.test(proposalId)) throw new Error('proposalId must be a non-negative integer string.');
  return BigInt(proposalId);
}


export class ProposalNotFound extends Error { constructor(id: string) { super(`Proposal ${id} not found.`); } }

export async function readConvictionProposal(
  input: GovernanceGetProposalInput,
  client: ReadClient,
  address: HexAddress
): Promise<ConvictionProposalState> {
  const chainId = input.chainId ?? 100;
  const activeChainId = await client.getChainId();
  if (activeChainId !== chainId) throw new Error(`RPC endpoint is connected to chain ${activeChainId}, requested ${chainId}.`);

  const proposalId = parseProposalId(input.proposalId);
  const result = await client.readContract<readonly [bigint, boolean, HexAddress, bigint, bigint, bigint, bigint, number, HexAddress, bigint]>({
    address: address,
    abi: convictionVotingAbi,
    functionName: 'getProposal',
    args: [proposalId]
  });
  const abstain = await client.readContract<bigint>({ address: address, abi: convictionVotingAbi, functionName: 'ABSTAIN_PROPOSAL_ID', args: [] });
  const reservedAbstain = proposalId === abstain;
  if (result[0] === 0n && !result[1] && result[2].toLowerCase() === '0x' + '0'.repeat(40) && result[3] === 0n && result[4] === 0n && result[5] === 0n && result[6] === 0n && result[7] === 0 && result[8].toLowerCase() === '0x' + '0'.repeat(40) && result[9] === 0n) {
    if (!reservedAbstain) throw new ProposalNotFound(proposalId.toString());
  }
  const statusCode = Number(result[7]);
  const status = statusCode === 0 ? 'Active'
    : statusCode === 1 ? 'Paused'
    : statusCode === 2 ? 'Cancelled'
    : statusCode === 3 ? 'Executed'
    : `Unknown(${statusCode})` as const;
  return {
    proposalId: proposalId.toString(),
    reservedAbstain,
    open: statusCode === 0,
    executed: statusCode === 3,
    status,
    statusCode,
    requestedAmount: result[0].toString(),
    stableRequestAmount: result[1],
    beneficiary: result[2],
    stakedTokens: result[3].toString(),
    convictionLast: result[4].toString(),
    blockLast: result[5].toString(),
    agreementActionId: result[6].toString(),
    submitter: result[8],
    threshold: result[9].toString()
  };
}

/** Read governance parameters and pool balance at one caller-selected block. */
export async function readConvictionParameters(client: ReadClient, address: HexAddress, blockNumber: bigint) {
  const read = <T>(functionName: string) => client.readContract<T>({ address, abi: convictionVotingAbi, functionName, args: [], blockNumber });
  const [vault, requestToken, stakeToken, decay, weight, maxRatio, base, totalStaked, minimumPercent, percentageBase] = await Promise.all([
    read<HexAddress>('vault'), read<HexAddress>('requestToken'), read<HexAddress>('stakeToken'), read<bigint>('decay'),
    read<bigint>('weight'), read<bigint>('maxRatio'), read<bigint>('D'), read<bigint>('totalStaked'),
    read<bigint>('minThresholdStakePercentage'), read<bigint>('ONE_HUNDRED_PERCENT')
  ]);
  if (![vault, requestToken, stakeToken].every(a => isAddress(a) && a.toLowerCase() !== zeroAddress)) throw new Error('Invalid conviction token or vault address.');
  const [poolBalance, supply] = await Promise.all([
    client.readContract<bigint>({ address: requestToken, abi: erc20Abi, functionName: 'balanceOf', args: [vault], blockNumber }),
    client.readContract<bigint>({ address: stakeToken, abi: erc20Abi, functionName: 'totalSupply', args: [], blockNumber })
  ]);
  if (percentageBase <= 0n || base <= 0n || decay >= base) throw new RangeError('Invalid conviction parameters.');
  const minimum = supply * minimumPercent / percentageBase;
  return { vault, requestToken, stakeToken, poolBalanceRaw: String(poolBalance), effectiveSupplyRaw: String(totalStaked > minimum ? totalStaked : minimum), totalStakedRaw: String(totalStaked), minimumStakeRaw: String(minimum),
    decay: String(decay), weight: String(weight), maxRatio: String(maxRatio), base: String(base) };
}

/** Read an account's proposal allocation at the specified block. */
export async function readProposalVoterStake(client: ReadClient, address: HexAddress, proposalId: string | number, account: HexAddress, blockNumber: bigint) {
  if (!isAddress(account)) throw new Error('Invalid account address.');
  return client.readContract<bigint>({ address, abi: convictionVotingAbi, functionName: 'getProposalVoterStake', args: [parseProposalId(proposalId), account], blockNumber });
}

export type StakeHistoryLog = { account: HexAddress; proposalId: bigint; amount: bigint; added: boolean; blockNumber: bigint; logIndex: number };
/** Reconstruct an allocation from bounded, complete events and reconcile it with the pinned getter. */
export async function readStakeHistory(
  client: ReadClient, address: HexAddress, proposalId: string | number, account: HexAddress, blockNumber: bigint,
  scan: (from: bigint, to: bigint) => Promise<readonly StakeHistoryLog[]>,
  options: {maxSpan?:bigint; pageSize?:bigint} = {}
) {
  if (!isAddress(account)) throw new Error('Invalid account address.');
  const id = parseProposalId(proposalId);
  const start = await client.readContract<bigint>({ address, abi: convictionVotingAbi, functionName: 'getInitializationBlock', args: [], blockNumber });
  const maxSpan=options.maxSpan ?? 10_000n, pageSize=options.pageSize ?? 2_000n;
  if (maxSpan<=0n || pageSize<=0n || start > blockNumber || blockNumber - start >= maxSpan) return null;
  const logs: StakeHistoryLog[] = [];
  for (let from = start; from <= blockNumber; from += pageSize) {
    const to = from + pageSize - 1n < blockNumber ? from + pageSize - 1n : blockNumber;
    const page = await scan(from, to);
    if (logs.length + page.length > 1000) throw new Error('Stake history exceeds limit.');
    for (const entry of page) {
      if (typeof entry.blockNumber !== 'bigint' || typeof entry.amount !== 'bigint' || typeof entry.added !== 'boolean' || entry.blockNumber < from || entry.blockNumber > to || entry.proposalId !== id || !isAddress(entry.account) || entry.amount < 0n || !Number.isSafeInteger(entry.logIndex) || entry.logIndex < 0) throw new Error('Invalid stake event.');
      if (entry.account.toLowerCase() === account.toLowerCase()) logs.push(entry);
    }
  }
  logs.sort((a, b) => a.blockNumber < b.blockNumber ? -1 : a.blockNumber > b.blockNumber ? 1 : a.logIndex - b.logIndex);
  let stake = 0n;
  const events = logs.map((entry, index) => {
    if (index && entry.blockNumber === logs[index - 1]!.blockNumber && entry.logIndex === logs[index - 1]!.logIndex) throw new Error('Duplicate stake event.');
    stake += entry.added ? entry.amount : -entry.amount;
    if (stake < 0n) throw new Error('Incomplete stake history.');
    return { blockNumber: String(entry.blockNumber), logIndex: String(entry.logIndex), amountRaw: String(entry.amount), added: entry.added, stakeAfterRaw: String(stake) };
  });
  if (stake !== await readProposalVoterStake(client, address, id.toString(), account, blockNumber)) throw new Error('Stake history does not match the pinned allocation.');
  return events;
}

/** Read and reconcile the complete account allocation at the caller's block. */
export async function readAccountSupport(client: ReadClient, address: HexAddress, account: HexAddress, blockNumber: bigint) {
  if (!isAddress(account)) throw new Error('Invalid account address.');
  const req = (functionName: string) => ({ address, abi: convictionVotingAbi, functionName, args: [account], blockNumber });
  const [total, ids] = await Promise.all([client.readContract<bigint>(req('getTotalVoterStake')), client.readContract<readonly bigint[]>(req('getVoterStakedProposals'))]);
  if (ids.length > 64 || new Set(ids.map(String)).size !== ids.length) throw new Error('Invalid voter proposal list.');
  const amounts = await Promise.all(ids.map(id => readProposalVoterStake(client, address, id.toString(), account, blockNumber)));
  if (amounts.some(amount => amount < 0n) || amounts.reduce((sum, amount) => sum + amount, 0n) !== total) throw new Error('Account allocations do not match total stake.');
  return { totalStakeRaw: String(total), proposals: ids.map((id, i) => ({ proposalId: String(id), stakeRaw: String(amounts[i]) })) };
}

export function reconciledCandidateCount(allocations: readonly bigint[], total: bigint): number | null {
  if (allocations.length > 64 || allocations.some(n => n < 0n) || allocations.reduce((sum,n)=>sum+n,0n) !== total) return null;
  return allocations.filter(n=>n>0n).length;
}

// Count only a complete bounded event history that reconciles to the pinned total.
export function reconciledSupporterCount(events: readonly StakeHistoryLog[], proposalId: bigint, total: bigint): number | null {
  if (events.length > 1000) return null;
  const sorted = [...events].sort((a,b) => a.blockNumber < b.blockNumber ? -1 : a.blockNumber > b.blockNumber ? 1 : a.logIndex - b.logIndex);
  const balances = new Map<string,bigint>();
  for (let i=0;i<sorted.length;i++) {
    const event=sorted[i]!;
    if (event.proposalId !== proposalId || event.amount < 0n || !Number.isSafeInteger(event.logIndex) || event.logIndex < 0 || !/^0x[0-9a-f]{40}$/i.test(event.account) || (i>0 && event.blockNumber === sorted[i-1]!.blockNumber && event.logIndex === sorted[i-1]!.logIndex)) return null;
    const key=event.account.toLowerCase(), amount=(balances.get(key) || 0n)+(event.added ? event.amount : -event.amount);
    if (amount < 0n) return null;
    balances.set(key,amount);
  }
  return [...balances.values()].reduce((sum,n)=>sum+n,0n) === total ? [...balances.values()].filter(n=>n>0n).length : null;
}
