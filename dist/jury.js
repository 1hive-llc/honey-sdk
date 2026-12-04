import { zeroAddress } from 'viem';
import { adapterAbi, classicAbi, coreAbi } from './kleros-abis.js';
export class JuryReadError extends Error {
}
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
/** Read a seat using a caller-supplied reader bound to the desired block. */
export function readJuryVote(read, kit, coreId, roundId, seat) {
    return read({ address: kit, abi: classicAbi, functionName: 'getVoteInfo', args: [coreId, roundId, seat] });
}
export async function observeJury(p, client, link, account) {
    const read = (address, abi, functionName, ...args) => client.readContract({ address, abi, functionName, args: [...args] });
    const { core } = link;
    const coreId = BigInt(link.coreDispute);
    const [count, reverse, paused] = await Promise.all([
        read(core, coreAbi, 'getNumberOfRounds', coreId),
        read(link.arbitrator, adapterAbi, 'agreementDisputeByCore', coreId),
        read(core, coreAbi, 'arbitrationPaused')
    ]);
    if (count === 0n || reverse !== BigInt(link.dispute))
        throw new JuryReadError();
    const roundId = count - 1n;
    const round = await read(core, coreAbi, 'getRoundInfo', coreId, roundId);
    if (round.drawnJurors.length > 256 ||
        BigInt(round.drawnJurors.length) > round.nbVotes ||
        (link.period !== 'evidence' && BigInt(round.drawnJurors.length) !== round.nbVotes))
        throw new JuryReadError();
    const [kit, params] = await Promise.all([
        read(core, coreAbi, 'disputeKits', round.disputeKitID),
        read(core, coreAbi, 'getAdditionalCourtParams', BigInt(link.courtId), round.courtParamsIndex)
    ]);
    if (same(kit, zeroAddress))
        throw new JuryReadError();
    const [kitCore, [known, current]] = await Promise.all([
        read(kit, classicAbi, 'core'), read(kit, classicAbi, 'coreDisputeIDToActive', coreId)
    ]);
    if (!same(kitCore, core) || !known)
        throw new JuryReadError();
    const seats = [];
    let votesCast = 0;
    for (let start = 0; start < round.drawnJurors.length; start += 16) {
        const owners = round.drawnJurors.slice(start, start + 16);
        const votes = await Promise.all(owners.map((owner, offset) => readJuryVote(req => read(req.address, req.abi, req.functionName, ...req.args), kit, coreId, roundId, BigInt(start + offset))
            .catch(error => { if (same(owner, account))
            throw error; return null; })));
        for (const [offset, owner] of owners.entries()) {
            const vote = votes[offset];
            if (!vote || !same(vote[0], owner) || (vote[3] && vote[2] > 2n)) {
                if (same(owner, account))
                    throw new JuryReadError();
                votesCast = null;
                continue;
            }
            const [, , choice, voted] = vote;
            if (voted && votesCast !== null)
                votesCast++;
            if (!same(owner, account))
                continue;
            if (seats.length >= 16)
                throw new JuryReadError();
            seats.push({ voteId: String(start + offset), voted, choice: voted ? String(choice) : null });
        }
    }
    const riskToken = await read(core, coreAbi, 'pinakion').catch(() => null);
    const canPreview = p.jurySimulation && current && link.state === 'Active Kleros case' && link.period === 'vote' &&
        !paused && !params.hiddenVotes && seats.some(seat => !seat.voted);
    return { kit, coreId, core, courtId: link.courtId, timesPerPeriod: params.timesPerPeriod,
        drawn: BigInt(round.drawnJurors.length) === round.nbVotes, jury: { kitActive: current, roundId: String(roundId), period: link.period, hiddenVotes: params.hiddenVotes, paused, seats, canPreview, votesCast: votesCast === null ? null : String(votesCast), totalSeats: round.nbVotes.toString(), stakeAtRiskRaw: link.state === 'Active Kleros case' && typeof round.pnkAtStakePerJuror === 'bigint' ? String(round.pnkAtStakePerJuror * BigInt(seats.length)) : null, feePoolRaw: typeof round.totalFeesForJurors === 'bigint' ? String(round.totalFeesForJurors) : null, feeToken: round.feeToken ?? null, riskToken } };
}
