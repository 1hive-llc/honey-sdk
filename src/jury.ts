import { zeroAddress, type Abi, type ContractFunctionArgs, type ContractFunctionName, type ContractFunctionReturnType } from 'viem';
import { adapterAbi, classicAbi, coreAbi } from './kleros-abis.js';
type HexAddress = `0x${string}`;
type ReadClient = { readContract<T = unknown>(request: { address: HexAddress; abi: readonly unknown[]; functionName: string; args?: unknown[]; blockNumber?: bigint }): Promise<T> };
export class JuryReadError extends Error {}
const same = (a: HexAddress, b: HexAddress) => a.toLowerCase() === b.toLowerCase();

/** Read a seat using a caller-supplied reader bound to the desired block. */
export function readJuryVote(read: (request: { address: HexAddress; abi: typeof classicAbi; functionName: 'getVoteInfo'; args: readonly [bigint, bigint, bigint] }) => Promise<readonly [HexAddress, `0x${string}`, bigint, boolean]>, kit: HexAddress, coreId: bigint, roundId: bigint, seat: bigint) {
  return read({ address: kit, abi: classicAbi, functionName: 'getVoteInfo', args: [coreId, roundId, seat] });
}

export async function observeJury(p: { jurySimulation: boolean }, client: ReadClient, link: {
  core: HexAddress; arbitrator: HexAddress; coreDispute: string; dispute: string; courtId: string;
  state: string; period: string;
}, account: HexAddress) {
  const read = <A extends Abi, F extends ContractFunctionName<A, 'view'>>(address: HexAddress, abi: A, functionName: F,
    ...args: ContractFunctionArgs<A, 'view', F> & readonly unknown[]) =>
    client.readContract<ContractFunctionReturnType<A, 'view', F>>({ address, abi, functionName, args: [...args] });
  const { core } = link;
  const coreId = BigInt(link.coreDispute);
  const [count, reverse, paused] = await Promise.all([
    read(core, coreAbi, 'getNumberOfRounds', coreId),
    read(link.arbitrator, adapterAbi, 'agreementDisputeByCore', coreId),
    read(core, coreAbi, 'arbitrationPaused')
  ]);
  if (count === 0n || reverse !== BigInt(link.dispute)) throw new JuryReadError();
  const roundId = count - 1n;
  const round = await read(core, coreAbi, 'getRoundInfo', coreId, roundId);
  if (round.drawnJurors.length > 256 ||
      BigInt(round.drawnJurors.length) > round.nbVotes ||
      (link.period !== 'evidence' && BigInt(round.drawnJurors.length) !== round.nbVotes)) throw new JuryReadError();
  const [kit, params] = await Promise.all([
    read(core, coreAbi, 'disputeKits', round.disputeKitID),
    read(core, coreAbi, 'getAdditionalCourtParams', BigInt(link.courtId), round.courtParamsIndex)
  ]);
  if (same(kit, zeroAddress)) throw new JuryReadError();
  const [kitCore, [known, current]] = await Promise.all([
    read(kit, classicAbi, 'core'), read(kit, classicAbi, 'coreDisputeIDToActive', coreId)
  ]);
  if (!same(kitCore, core) || !known) throw new JuryReadError();
  const seats = [];
  let votesCast: number | null = 0;
  for (let start = 0; start < round.drawnJurors.length; start += 16) {
    const owners = round.drawnJurors.slice(start, start + 16);
    const votes = await Promise.all(owners.map((owner, offset) =>
      readJuryVote(req => read(req.address, req.abi, req.functionName, ...req.args), kit, coreId, roundId, BigInt(start + offset))
        .catch(error => { if (same(owner, account)) throw error; return null; })));
    for (const [offset, owner] of owners.entries()) {
      const vote = votes[offset];
      if (!vote || !same(vote[0], owner) || (vote[3] && vote[2] > 2n)) {
        if (same(owner, account)) throw new JuryReadError();
        votesCast = null;
        continue;
      }
      const [, , choice, voted] = vote;
      if (voted && votesCast !== null) votesCast++;
      if (!same(owner, account)) continue;
      if (seats.length >= 16) throw new JuryReadError();
      seats.push({ voteId: String(start + offset), voted, choice: voted ? String(choice) : null });
    }
  }
  const riskToken = await read(core, coreAbi, 'pinakion').catch(() => null);
  const canPreview = p.jurySimulation && current && link.state === 'Active Kleros case' && link.period === 'vote' &&
    !paused && !params.hiddenVotes && seats.some(seat => !seat.voted);
  return { kit, coreId, core, courtId: link.courtId, timesPerPeriod: params.timesPerPeriod,
    drawn: BigInt(round.drawnJurors.length) === round.nbVotes, jury: { kitActive: current, roundId: String(roundId), period: link.period, hiddenVotes: params.hiddenVotes, paused, seats, canPreview, votesCast: votesCast === null ? null : String(votesCast), totalSeats: round.nbVotes.toString(), stakeAtRiskRaw: link.state === 'Active Kleros case' && typeof round.pnkAtStakePerJuror === 'bigint' ? String(round.pnkAtStakePerJuror * BigInt(seats.length)) : null, feePoolRaw: typeof round.totalFeesForJurors === 'bigint' ? String(round.totalFeesForJurors) : null, feeToken: round.feeToken ?? null, riskToken } };
}
