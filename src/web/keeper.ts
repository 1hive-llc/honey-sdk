import { decodeFunctionResult, encodeFunctionData, getAddress, parseAbiItem, zeroAddress, type Abi, type Address, type ContractFunctionArgs,
  type ContractFunctionName, type ContractFunctionReturnType, type Hex } from 'viem';
import { erc20Abi } from '../abis/erc20.js';
import { adapterAbi, blockhashRngAbi, classicAbi, coreAbi, eligibilityAbi, readHiddenVotes, sortitionAbi } from '../kleros-abis.js';
import { courtReopenStep } from './jury-draw.js';
import type { ChainClient } from '../onehive/clients/chain.js';
import type { observeJury } from './jury.js';
import { QueryFailure, validAddress, type Profile } from './profile.js';
import type { StakeDeps } from './stake.js';

type Reader = Pick<ChainClient, 'readContract'>;
const read = <A extends Abi, F extends ContractFunctionName<A, 'view'>>(client: Reader, address: Address, abi: A, functionName: F,
  ...args: ContractFunctionArgs<A, 'view', F> & readonly unknown[]) =>
  client.readContract<ContractFunctionReturnType<A, 'view', F>>({ address, abi, functionName, args: [...args] });

/** Hidden-votes answer at one block hash, for stake previews. */
export function hiddenVotesAtBlock(rpc: StakeDeps, core: Address, court: bigint, hash: Hex) {
  const call = async (functionName: 'getAdditionalCourtParams' | 'getTimesPerPeriod', args: readonly bigint[]): Promise<unknown> => {
    const binding = { abi: coreAbi as Abi, functionName, args };
    return decodeFunctionResult({ ...binding, data: await rpc.call({ to: core, data: encodeFunctionData(binding) }, hash) });
  };
  return readHiddenVotes(index => call('getAdditionalCourtParams', [court, index]) as Promise<{ hiddenVotes: boolean; timesPerPeriod: readonly bigint[] }>,
    () => call('getTimesPerPeriod', [court]) as Promise<readonly bigint[]>);
}

/** Group settings every Keeper page needs, read at one block. */
export async function readKeeperGroup(p: Profile, client: Reader) {
  if (!p.adapter || !p.stake) throw new QueryFailure('stake-not-configured');
  const core = getAddress(p.stake.core), adapter = getAddress(p.adapter), court = BigInt(p.stake.courtId);
  const [adapterCore, adapterToken, token, module, row, symbol, decimals] = await Promise.all([
    read(client, adapter, adapterAbi, 'core'), read(client, adapter, adapterAbi, 'honey'), read(client, core, coreAbi, 'pinakion'),
    read(client, core, coreAbi, 'sortitionModule'), read(client, core, coreAbi, 'courts', court),
    read(client, p.honey, erc20Abi, 'symbol'), read(client, p.honey, erc20Abi, 'decimals')
  ]);
  const [, minimum, alpha, , eligibility] = row;
  if (adapterCore !== core || adapterToken !== p.honey || token !== p.honey || decimals !== 18 || module === zeroAddress ||
      minimum === 0n || eligibility === zeroAddress || !/^[a-zA-Z0-9._-]{1,16}$/.test(symbol)) throw new QueryFailure('unavailable');
  const [moduleCore, phase, totalStaked, maxStakePerJuror, maxTotalStaked, first, last, hiddenVotes] = await Promise.all([
    read(client, module, sortitionAbi, 'core'), read(client, module, sortitionAbi, 'phase'), read(client, module, sortitionAbi, 'totalStaked'),
    read(client, module, sortitionAbi, 'maxStakePerJuror'), read(client, module, sortitionAbi, 'maxTotalStaked'),
    read(client, module, sortitionAbi, 'delayedStakeReadIndex'), read(client, module, sortitionAbi, 'delayedStakeWriteIndex'),
    readHiddenVotes(index => read(client, core, coreAbi, 'getAdditionalCourtParams', court, index), () => read(client, core, coreAbi, 'getTimesPerPeriod', court))
  ]);
  if (moduleCore !== core) throw new QueryFailure('unavailable');
  return { core, module, court, eligibility, first, last,
    view: { token: { symbol, decimals: 18 }, minimumStakeRaw: String(minimum),
      // The core holds minimum stake x alpha / 10000 for each seat drawn (KlerosCore.createDispute).
      heldPerSeatRaw: String(minimum * alpha / 10_000n), hiddenVotes, stakingOpen: phase === 0,
      totalStakedRaw: String(totalStaked), maxStakePerJurorRaw: String(maxStakePerJuror),
      maxTotalStakedRaw: String(maxTotalStaked), waitingChanges: first > last ? '0' : String(last - first + 1n) } };
}

/** One member's standing in the Keeper group. */
export async function readKeeperStanding(p: Profile, client: Reader, group: Awaited<ReturnType<typeof readKeeperGroup>>, input: Address) {
  const account = getAddress(input);
  const { core, module, court, eligibility, first, last } = group;
  const [nft, allowed, balances, balance, collect] = await Promise.all([
    read(client, core, coreAbi, 'jurorNft'), read(client, eligibility, eligibilityAbi, 'isEligible', account, court),
    read(client, module, sortitionAbi, 'getJurorBalance', account, court), read(client, p.honey, erc20Abi, 'balanceOf', account),
    read(client, module, sortitionAbi, 'getJurorLeftoverPNK', account)
  ]);
  const eligible = allowed && (nft === zeroAddress || await read(client, nft, erc20Abi, 'balanceOf', account) > 0n);
  let queuedStakeRaw: string[] | null = null;
  if (first > last) queuedStakeRaw = [];
  else if (last - first < 64n) {
    queuedStakeRaw = [];
    for (let index = first; index <= last; index++) {
      const [owner, id, target] = await read(client, module, sortitionAbi, 'delayedStakes', index);
      if (owner.toLowerCase() === account.toLowerCase() && BigInt(id) === court) queuedStakeRaw.push(String(target));
    }
  }
  const [total, held, staked] = balances;
  return { account, eligible, stakeRaw: String(staked), heldRaw: String(held), depositedRaw: String(total), balanceRaw: String(balance),
    queuedStakeRaw, collectRaw: String(collect) };
}

type JuryView = Awaited<ReturnType<typeof observeJury>>;
/** What one case means for one Keeper: seats, held amount, tally, and the result once settled. */
export async function readKeeperCase(client: Reader, view: JuryView) {
  const { core, coreId, kit, jury } = view;
  const roundId = BigInt(jury.roundId);
  const [round, dispute] = await Promise.all([read(client, core, coreAbi, 'getRoundInfo', coreId, roundId), read(client, core, coreAbi, 'disputes', coreId)]);
  const period = dispute[2], drawn = round.drawnJurors.length;
  let tally: { refuse: string; challenger: string; submitter: string } | null = null;
  if (drawn <= 64) {
    try {
      const votes = await Promise.all(round.drawnJurors.map((_owner, seat) => read(client, kit, classicAbi, 'getVoteInfo', coreId, roundId, BigInt(seat))));
      const count = (choice: bigint) => String(votes.filter(vote => vote[3] && vote[2] === choice).length);
      tally = { refuse: count(0n), challenger: count(1n), submitter: count(2n) };
    } catch { tally = null; }
  }
  let ruling: { choice: string; tied: boolean } | null = null;
  if (period >= 3) {
    const [choice, tied] = await read(client, core, coreAbi, 'currentRuling', coreId);
    if (choice <= 2n) ruling = { choice: String(choice), tied };
  }
  const held = round.pnkAtStakePerJuror;
  let settled = false;
  let result: { returnedRaw: string; lossSeats: number; removed: boolean } | null = null;
  if (period === 4 && ruling && BigInt(drawn) === round.nbVotes) {
    const coherent = await read(client, kit, classicAbi, 'getCoherentCount', coreId, roundId);
    settled = round.repartitions >= (coherent === 0n ? BigInt(drawn) : BigInt(drawn) * 2n);
    if (settled && jury.seats.length) {
      const withResult = jury.seats.filter(seat => seat.voted && (ruling!.tied || seat.choice === ruling!.choice)).length;
      result = { returnedRaw: String(held * BigInt(withResult)), lossSeats: jury.seats.length - withResult,
        removed: jury.seats.some(seat => !seat.voted) };
    }
  }
  return { coreId: String(coreId), periodIndex: period, periodStartedAt: String(dispute[4]), repartitions: String(round.repartitions), heldPerSeatRaw: String(held), tally, ruling, settled, result };
}

export const keeperPeriodEvent = parseAbiItem('event NewPeriod(uint256 indexed _disputeID, uint8 _period)');
export const keeperVoteEvent = parseAbiItem('event VoteCast(uint256 indexed _coreDisputeID, address indexed _juror, uint256[] _voteIDs, uint256 indexed _choice, string _justification)');
export const keeperRewardEvent = parseAbiItem('event JurorRewardPenalty(address indexed _account, uint256 indexed _disputeID, uint256 indexed _roundID, uint256 _degreeOfCoherencyPnk, uint256 _degreeOfCoherencyFee, int256 _amountPnk, int256 _amountFee, address _feeToken)');
export const keeperStakeEvent = parseAbiItem('event StakeSet(address indexed _address, uint256 _courtID, uint256 _amount, uint256 _amountAllCourts)');
export const keeperTransferEvent = parseAbiItem('event Transfer(address indexed from, address indexed to, uint256 value)');

export type KeeperAction = { account: Address; action: 'collect' | 'apply-waiting' | 'reopen-staking'; blockHash?: Hex | undefined };
/** One Keeper block pin shared by the action previews: the bound core, its module and token, read at one block hash. */
async function pinKeeper(p: Profile, input: { account: string; blockHash?: Hex | undefined }, rpc: StakeDeps) {
  if (!p.jurySimulation || !p.adapter || !p.stake || !validAddress(input.account)) throw new QueryFailure('stake-not-ready');
  if (await rpc.chain() !== p.chainId) throw new QueryFailure('wrong-chain');
  let block: Awaited<ReturnType<StakeDeps['block']>> | undefined;
  try { block = input.blockHash ? await rpc.blockByHash?.(input.blockHash) : await rpc.block(); }
  catch { throw new QueryFailure('unavailable'); }
  if (!block?.hash || block.number === null ||
      (input.blockHash && input.blockHash.toLowerCase() !== block.hash.toLowerCase())) throw new QueryFailure('unavailable');
  const { hash, number } = block;
  const account = getAddress(input.account), core = getAddress(p.stake.core);
  const client: Reader = { async readContract<T>(request: Parameters<ChainClient['readContract']>[0]) {
    const binding = { abi: request.abi as Abi, functionName: request.functionName, args: request.args ?? [] };
    try { return decodeFunctionResult({ abi: binding.abi, functionName: binding.functionName, data: await rpc.call({ to: request.address, data: encodeFunctionData(binding) }, hash) }) as T; }
    catch { throw new QueryFailure('unavailable'); }
  } };
  const [module, token] = await Promise.all([read(client, core, coreAbi, 'sortitionModule'), read(client, core, coreAbi, 'pinakion')]);
  if (module === zeroAddress || token !== p.honey || await read(client, module, sortitionAbi, 'core') !== core) throw new QueryFailure('unavailable');
  return { hash, number, account, core, module, client };
}

/** Reopen-staking gate. Closed by default: the caller must set BOTH verifiedTestDao and the trusted runtime drawRng pin
 * (never client input). The module's RNG must match that pin and be consumed only by this module.
 * Signing still re-checks the RNG codehash/consumer/checkpoint, exact 2 -> 0 effect and NewPhase(0) in checkTransaction/checkReceipt. */
async function readReopen(p: Profile, client: Reader, module: Address) {
  if (!p.verifiedTestDao || !p.drawRng || !validAddress(p.drawRng)) throw new QueryFailure('stake-not-ready');
  const rng = await read(client, module, sortitionAbi, 'rng');
  if (rng !== getAddress(p.drawRng) || await read(client, rng, blockhashRngAbi, 'consumer') !== module) throw new QueryFailure('stake-not-ready');
  const [phase, disputesWithoutJurors] = await Promise.all([read(client, module, sortitionAbi, 'phase'), read(client, module, sortitionAbi, 'disputesWithoutJurors')]);
  return { phase, disputesWithoutJurors, step: courtReopenStep({ phase, disputesWithoutJurors }) };
}

/** Block-pinned discovery of the court reopen-staking step for the Keeper page. Never offered from a case. */
export async function discoverKeeperReopen(p: Profile, input: { account: Address; blockHash?: Hex | undefined }, rpc: StakeDeps) {
  const { hash, number, module, client } = await pinKeeper(p, input, rpc);
  const { phase, disputesWithoutJurors, step } = await readReopen(p, client, module);
  return { action: 'reopen-staking' as const, block: String(number), blockHash: hash, module, phase, disputesWithoutJurors: String(disputesWithoutJurors),
    available: step.step === 'reopen-staking', ...(step.step === 'none' ? { reason: step.reason } : {}) };
}

/** Block-pinned previews for the Keeper module calls. Targets come from the bound Keeper core. One call per preview, never batched. */
export async function queryKeeperAction(p: Profile, input: KeeperAction, rpc: StakeDeps) {
  const { hash, number, account, module, client } = await pinKeeper(p, input, rpc);
  let data: Hex, extra: { collectRaw: string } | { iterations: string } | { phase: { from: '2'; to: '0' }; disputesWithoutJurors: '0'; intent: { kind: 'court.passPhase'; phase: '2' } };
  if (input.action === 'collect') {
    const amount = await read(client, module, sortitionAbi, 'getJurorLeftoverPNK', account);
    if (amount === 0n) throw new QueryFailure('stake-not-ready');
    data = encodeFunctionData({ abi: sortitionAbi, functionName: 'withdrawLeftoverPNK', args: [account] });
    extra = { collectRaw: String(amount) };
  } else if (input.action === 'apply-waiting') {
    const [phase, first, last] = await Promise.all([read(client, module, sortitionAbi, 'phase'), read(client, module, sortitionAbi, 'delayedStakeReadIndex'), read(client, module, sortitionAbi, 'delayedStakeWriteIndex')]);
    if (phase !== 0 || first > last) throw new QueryFailure('stake-not-ready');
    const waiting = last - first + 1n, iterations = waiting > 16n ? 16n : waiting;
    data = encodeFunctionData({ abi: sortitionAbi, functionName: 'executeDelayedStakes', args: [iterations] });
    extra = { iterations: String(iterations) };
  } else if (input.action === 'reopen-staking') {
    if ((await readReopen(p, client, module)).step.step !== 'reopen-staking') throw new QueryFailure('stake-not-ready');
    data = encodeFunctionData({ abi: sortitionAbi, functionName: 'passPhase' });
    extra = { phase: { from: '2', to: '0' }, disputesWithoutJurors: '0', intent: { kind: 'court.passPhase', phase: '2' } };
  } else throw new QueryFailure('stake-not-ready');
  try { if (await rpc.call({ to: module, from: account, data }, hash) !== '0x') throw Error(); }
  catch { throw new QueryFailure('simulation'); }
  return { account, action: input.action, block: String(number), blockHash: hash, ...extra, tx: { chainId: p.chainId, from: account, to: module, data, value: '0' }, submitted: false as const };
}
