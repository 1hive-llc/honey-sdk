import { hexToBytes } from 'viem';
import { observeJury as readJury, JuryReadError } from '../jury.js';
import { encodeFunctionData, parseAbiItem } from 'viem';
import { classicAbi } from '../kleros-abis.js';
import { QueryFailure } from './profile.js';
export const evidenceEvent = parseAbiItem('event EvidenceSubmitted(uint256 indexed disputeId, address indexed submitter, bytes evidence)');
const choices = { refuse: 0n, challenger: 1n, submitter: 2n };
function decodeEvidence(hex) {
    if (hex.length > 4098)
        return '[Evidence reference exceeds display limit]';
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(hexToBytes(hex));
    }
    catch {
        return hex;
    }
}
export async function readPartyEvidence(p, deps, adapter, dispute, block) {
    const result = { status: 'not-configured', items: [] };
    if (p.evidenceFromBlock === undefined)
        return result;
    result.status = 'unavailable';
    const first = BigInt(p.evidenceFromBlock);
    if (first > block)
        return result;
    if (deps.indexedEvidence) {
        try {
            const indexed = await deps.indexedEvidence(adapter, dispute, first, block);
            if (indexed !== null) {
                if (indexed.length > 100)
                    return result;
                for (const log of indexed)
                    result.items.push({ submitter: log.args.submitter, uri: decodeEvidence(log.args.evidence), transactionHash: log.transactionHash, block: log.blockNumber?.toString() ?? null });
                result.status = 'complete';
                return result;
            }
        }
        catch {
            result.items = [];
        }
    }
    // shortcut: bounded RPC scan for recent deployments; use an index for older deployments.
    if (block - first >= 10000n)
        return result;
    try {
        for (let start = first; start <= block; start += 2000n) {
            const end = start + 1999n;
            const logs = await deps.evidence(adapter, dispute, start, end < block ? end : block);
            if (result.items.length + logs.length > 100)
                throw new Error();
            for (const log of logs)
                result.items.push({ submitter: log.args.submitter, uri: decodeEvidence(log.args.evidence), transactionHash: log.transactionHash, block: log.blockNumber?.toString() ?? null });
        }
        result.status = 'complete';
    }
    catch {
        result.items = [];
    }
    return result;
}
export async function observeJury(p, client, link, account) {
    try {
        return await readJury(p, client, link, account);
    }
    catch (error) {
        if (error instanceof JuryReadError)
            throw new QueryFailure('unavailable');
        throw error;
    }
}
export async function previewBallot(input, view, deps, block, chainId) {
    const { jury, kit, coreId } = view;
    if (!jury.canPreview || jury.roundId !== input.roundId ||
        input.voteIds.some(id => !jury.seats.some(seat => seat.voteId === id && !seat.voted)))
        throw new QueryFailure('jury-not-ready');
    const args = [coreId, input.voteIds.map(BigInt), choices[input.choice], 0n, input.justification];
    const data = encodeFunctionData({ abi: classicAbi, functionName: 'castVote', args });
    try {
        await deps.simulateBallot(kit, input.account, args, block);
    }
    catch {
        throw new QueryFailure('simulation');
    }
    return { coreId: String(coreId), simulation: 'success', method: 'castVote', from: input.account, to: kit, gas: null, block: String(block), roundId: jury.roundId, tx: { chainId, from: input.account, to: kit, data, value: '0' } };
}
