import { encodeFunctionData, getAddress, zeroAddress } from 'viem';
import { erc20Abi } from '../abis/erc20.js';
import { adapterAbi, coreAbi, eligibilityAbi, sortitionAbi } from '../kleros-abis.js';
import { commands } from '../kleros-court/commands.js';
import { planCourtCommand } from '../kleros-court/run.js';
import { CourtError, MissingRead, Snapshot } from '../kleros-court/snapshot.js';
import { hiddenVotesAtBlock } from './keeper.js';
import { QueryFailure } from './profile.js';
function view(s, adapter, core, court, account, canPreview, honey, includeToken) {
    if (s.read(adapterAbi, adapter, 'core', []) !== core || s.read(adapterAbi, adapter, 'honey', []) !== honey ||
        s.read(coreAbi, core, 'pinakion', []) !== honey || s.read(erc20Abi, honey, 'decimals', []) !== 18) {
        throw new QueryFailure('unavailable');
    }
    const module = s.read(coreAbi, core, 'sortitionModule', []);
    if (module === zeroAddress || s.read(sortitionAbi, module, 'core', []) !== core)
        throw new QueryFailure('unavailable');
    const [, minimum, , , eligibility] = s.read(coreAbi, core, 'courts', [court]);
    if (minimum === 0n || eligibility === zeroAddress)
        throw new QueryFailure('unavailable');
    const nft = s.read(coreAbi, core, 'jurorNft', []);
    const eligible = s.read(eligibilityAbi, eligibility, 'isEligible', [account, court]) &&
        (nft === zeroAddress || s.read(erc20Abi, nft, 'balanceOf', [account]) > 0n);
    const [total, locked, current] = s.read(sortitionAbi, module, 'getJurorBalance', [account, court]);
    const maxStakePerJuror = s.read(sortitionAbi, module, 'maxStakePerJuror', []);
    const maxTotalStaked = s.read(sortitionAbi, module, 'maxTotalStaked', []);
    const totalStaked = s.read(sortitionAbi, module, 'totalStaked', []);
    const symbol = includeToken ? s.read(erc20Abi, honey, 'symbol', []) : undefined;
    if (symbol !== undefined && !/^[a-zA-Z0-9._-]{1,16}$/.test(symbol))
        throw new QueryFailure('unavailable');
    const balance = s.read(erc20Abi, honey, 'balanceOf', [account]);
    const allowance = s.read(erc20Abi, honey, 'allowance', [account, core]);
    let queuedStakeRaw = null;
    if (includeToken) {
        const first = s.read(sortitionAbi, module, 'delayedStakeReadIndex', []), last = s.read(sortitionAbi, module, 'delayedStakeWriteIndex', []);
        if (first > last)
            queuedStakeRaw = [];
        else if (last - first < 64n) {
            const queued = [];
            for (let i = first; i <= last; i++) {
                const [owner, id, target] = s.read(sortitionAbi, module, 'delayedStakes', [i]);
                if (owner.toLowerCase() === account.toLowerCase() && id === court)
                    queued.push(String(target));
            }
            queuedStakeRaw = queued;
        }
    }
    return { account, courtId: String(court), blockHash: s.block.blockHash, block: s.block.blockNumber,
        currentStakeRaw: String(current), totalStakeRaw: String(total), totalLockedRaw: String(locked), minimumStakeRaw: String(minimum),
        maxStakePerJurorRaw: String(maxStakePerJuror), maxTotalStakedRaw: String(maxTotalStaked), totalStakedRaw: String(totalStaked),
        ...(symbol === undefined ? {} : { token: { symbol, decimals: 18 }, queuedStakeRaw }), balanceRaw: String(balance), allowanceRaw: String(allowance), eligible, canPreview };
}
export function stakeTargetRaw(value) {
    const [whole, fraction = ''] = value.split('.');
    return BigInt(whole + fraction.padEnd(18, '0'));
}
export async function withStakeSnapshot(p, input, rpc, evaluate, includeToken = false) {
    if (!p.adapter || !p.stake)
        throw new QueryFailure('stake-not-configured');
    const isPreview = 'mode' in input || 'target' in input;
    if (isPreview && !p.jurySimulation)
        throw new QueryFailure('stake-not-ready');
    if (await rpc.chain() !== p.chainId)
        throw new QueryFailure('wrong-chain');
    const { hash, number, timestamp } = await rpc.block();
    if (hash === null || number === null)
        throw new QueryFailure('unavailable');
    const account = getAddress(input.account);
    const { core, courtId } = p.stake;
    const calls = [];
    const recording = { chainId: p.chainId, blockNumber: String(number), blockHash: hash, timestamp: String(timestamp), calls };
    // Display reads can fetch independent pinned values concurrently. The same
    // Snapshot still validates every value; previews retain the original path.
    if (includeToken && !isPreview) {
        const add = async (requests) => {
            const results = await Promise.allSettled(requests.map(call => rpc.call(call, hash)));
            results.forEach((result, i) => { if (result.status === 'fulfilled')
                calls.push({ ...requests[i], result: result.value }); });
        };
        const id = BigInt(courtId);
        await add([
            { to: p.adapter, data: encodeFunctionData({ abi: adapterAbi, functionName: 'core', args: [] }) },
            { to: p.adapter, data: encodeFunctionData({ abi: adapterAbi, functionName: 'honey', args: [] }) },
            { to: core, data: encodeFunctionData({ abi: coreAbi, functionName: 'pinakion', args: [] }) },
            { to: core, data: encodeFunctionData({ abi: coreAbi, functionName: 'sortitionModule', args: [] }) },
            { to: core, data: encodeFunctionData({ abi: coreAbi, functionName: 'courts', args: [id] }) },
            { to: core, data: encodeFunctionData({ abi: coreAbi, functionName: 'jurorNft', args: [] }) },
            { to: p.honey, data: encodeFunctionData({ abi: erc20Abi, functionName: 'decimals', args: [] }) },
            { to: p.honey, data: encodeFunctionData({ abi: erc20Abi, functionName: 'symbol', args: [] }) },
            { to: p.honey, data: encodeFunctionData({ abi: erc20Abi, functionName: 'balanceOf', args: [account] }) },
            { to: p.honey, data: encodeFunctionData({ abi: erc20Abi, functionName: 'allowance', args: [account, core] }) }
        ]);
        try {
            const preloaded = new Snapshot(recording), module = preloaded.read(coreAbi, core, 'sortitionModule', []), nft = preloaded.read(coreAbi, core, 'jurorNft', []);
            const [, , , , eligibility] = preloaded.read(coreAbi, core, 'courts', [id]);
            const next = [
                { to: module, data: encodeFunctionData({ abi: sortitionAbi, functionName: 'core', args: [] }) },
                { to: module, data: encodeFunctionData({ abi: sortitionAbi, functionName: 'getJurorBalance', args: [account, id] }) },
                { to: module, data: encodeFunctionData({ abi: sortitionAbi, functionName: 'delayedStakeReadIndex', args: [] }) },
                { to: module, data: encodeFunctionData({ abi: sortitionAbi, functionName: 'delayedStakeWriteIndex', args: [] }) },
                { to: module, data: encodeFunctionData({ abi: sortitionAbi, functionName: 'maxStakePerJuror', args: [] }) },
                { to: module, data: encodeFunctionData({ abi: sortitionAbi, functionName: 'maxTotalStaked', args: [] }) },
                { to: module, data: encodeFunctionData({ abi: sortitionAbi, functionName: 'totalStaked', args: [] }) },
                { to: eligibility, data: encodeFunctionData({ abi: eligibilityAbi, functionName: 'isEligible', args: [account, id] }) }
            ];
            if (nft !== zeroAddress)
                next.push({ to: nft, data: encodeFunctionData({ abi: erc20Abi, functionName: 'balanceOf', args: [account] }) });
            await add(next);
        }
        catch { /* Missing or invalid prefetches follow the ordinary checked path. */ }
    }
    for (;;) {
        try {
            const s = new Snapshot(recording);
            const current = view(s, p.adapter, core, BigInt(courtId), account, p.jurySimulation, p.honey, includeToken);
            return await evaluate(current, s, core, courtId, account, hash);
        }
        catch (error) {
            if (!(error instanceof MissingRead)) {
                if (isPreview && error instanceof CourtError) {
                    const code = {
                        'Juror stake cap exceeded.': 'stake-juror-cap',
                        'Total stake cap exceeded.': 'stake-total-cap',
                        'Core asset operations are paused.': 'stake-paused',
                        'Wallet has reached the maximum number of court paths.': 'stake-court-limit',
                    }[error.message] ?? 'stake-not-ready';
                    throw new QueryFailure(code);
                }
                throw error;
            }
            if (calls.length >= 256)
                throw new QueryFailure('unavailable');
            const { to, data } = error.request;
            calls.push({ to, data, result: await rpc.call({ to, data }, hash) });
        }
    }
}
export async function queryStake(p, input, rpc) {
    return withStakeSnapshot(p, input, rpc, async (current, s, core, courtId, account, hash) => {
        if (!('target' in input))
            return current;
        const target = stakeTargetRaw(input.target);
        if (!current.eligible && target > BigInt(current.currentStakeRaw))
            throw new QueryFailure('stake-ineligible');
        // A drawn Keeper could not rule from this app under hidden votes, so no new stake is prepared unless they are confirmed off.
        if (target > BigInt(current.currentStakeRaw) && await hiddenVotesAtBlock(rpc, core, BigInt(courtId), hash) !== false)
            throw new QueryFailure('stake-hidden-votes');
        if (String(target) === current.currentStakeRaw)
            throw new QueryFailure('stake-not-ready');
        const request = commands.parse({ command: 'stake', chainId: p.chainId, core, courtId, honey: p.honey, from: account, targetRaw: String(target) });
        const result = planCourtCommand(request, s).data;
        if (!result || !('delivery' in result) || !('previousStakeRaw' in result) || result.previousStakeRaw !== current.currentStakeRaw ||
            !['immediate', 'delayed'].includes(result.delivery) || !('preview' in result) || !result.preview)
            throw new QueryFailure('stake-not-ready');
        try {
            await rpc.call({ to: core, from: account, data: result.preview.data }, hash);
        }
        catch {
            throw new QueryFailure('simulation');
        }
        return { ...current, targetStakeRaw: String(target), delivery: result.delivery, tx: { chainId: p.chainId, from: account, to: result.preview.to, data: result.preview.data, value: result.preview.value }, submitted: false };
    }, !('target' in input));
}
