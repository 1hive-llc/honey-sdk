import { describe, expect, it } from 'vitest';
import { decodeFunctionData, encodeFunctionResult, getAddress, type Abi, type Address, type Hex } from 'viem';
import { coreAbi, sortitionAbi, blockhashRngAbi } from '../../src/kleros-abis.js';
import { agreementResolutionAbi } from '../../src/abis/agreement.js';
import { ONEHIVE, TOKENS } from '../../src/onehive/addresses.js';
import { queryCaseActions } from '../../src/web/case-actions.js';
import type { StakeDeps } from '../../src/web/stake.js';
import { actor, adapter, core, fixture, otherJuror, profile } from './fixture.js';

const sortition = '0x9999999999999999999999999999999999999999' as Address;
const rng = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' as Address;
const p = { ...profile, drawRng: getAddress(rng), stake: { core: core as Address, courtId: '5' },
  contracts: { agreement: ONEHIVE.AGREEMENT, conviction: ONEHIVE.CONVICTION_VOTING } };
const input = { id: '21', account: actor } as const;

/** Wraps the shared linked fixture, pinning only the dispute period, round seats/draws and sortition/RNG reads.
 * Everything else (proposal -> action -> challenge -> adapter -> core linkage, block pin, simulation routing)
 * flows through the real fixture so queryCaseActions runs its production call chain. */
function setup(o: { period?: number; nbVotes?: bigint; drawn?: Address[]; phase?: number; consumerMismatch?: boolean;
  linked?: boolean; badReverse?: boolean } = {}) {
  const base = fixture({ stakePhase: 0, ...(o.linked === false ? { linked: false } : {}), ...(o.badReverse ? { badReverse: true } : {}) }).stake!;
  const calls: { to: Address; name: string; args: readonly unknown[] | undefined }[] = [];
  const period = o.period ?? 0, nbVotes = o.nbVotes ?? 1n, drawn = o.drawn ?? [];
  const rpc: StakeDeps = { ...base, async call(tx, hash) {
    if (hash !== (await base.block()).hash) throw new Error('Unpinned call');
    if (tx.from && tx.from !== actor) throw new Error('Wrong simulation sender');
    const to = tx.to.toLowerCase();
    if (tx.from) {
      const abi: Abi = to === core.toLowerCase() ? coreAbi : to === sortition.toLowerCase() ? sortitionAbi : agreementResolutionAbi;
      const decoded = decodeFunctionData({ abi, data: tx.data });
      calls.push({ to: tx.to, name: decoded.functionName, args: decoded.args });
      return decoded.functionName === 'draw' ? (('0x' + '00'.repeat(31) + '01') as Hex) : '0x';
    }
    if (to === sortition.toLowerCase()) {
      const abi: Abi = sortitionAbi;
      const { functionName } = decodeFunctionData({ abi, data: tx.data });
      const values: Record<string, unknown> = { core, rng, phase: o.phase ?? 0, lastPhaseChange: 1759990000n, minStakingTime: 60n, disputesWithoutJurors: 1n };
      if (!(functionName in values)) throw new Error('Unexpected sortition read');
      return encodeFunctionResult({ abi, functionName, result: values[functionName] });
    }
    if (to === rng.toLowerCase()) {
      const abi: Abi = blockhashRngAbi;
      const { functionName } = decodeFunctionData({ abi, data: tx.data });
      const values: Record<string, unknown> = { consumer: o.consumerMismatch ? actor : sortition, isRandomnessReady: true, getRandomnessReadyTimestamp: 1759990001n };
      if (!(functionName in values)) throw new Error('Unexpected RNG read');
      return encodeFunctionResult({ abi, functionName, result: values[functionName] });
    }
    if (to === core.toLowerCase()) {
      const abi: Abi = coreAbi;
      const { functionName } = decodeFunctionData({ abi, data: tx.data });
      if (functionName === 'sortitionModule') return encodeFunctionResult({ abi, functionName, result: sortition });
      if (functionName === 'arbitrationPauseGracePeriodEnd') return encodeFunctionResult({ abi, functionName, result: 0n });
      if (functionName === 'disputes') return encodeFunctionResult({ abi, functionName, result: [5n, adapter as Address, period, false, 3n] });
      if (functionName === 'getRoundInfo') return encodeFunctionResult({ abi, functionName, result: {
        disputeKitID: 1n, pnkAtStakePerJuror: 50n, totalFeesForJurors: 100n, nbVotes, repartitions: 0n, pnkPenalties: 0n,
        drawnJurors: drawn, drawnJurorFromCourtIDs: drawn.map(() => 5n), sumFeeRewardPaid: 0n, sumPnkRewardPaid: 0n,
        feeToken: TOKENS.HNY as Address, drawIterations: BigInt(drawn.length), courtParamsIndex: 0n, __gap: Array(10).fill(0n) } });
    }
    return base.call(tx, hash);
  } };
  return { rpc, calls };
}

describe('one-seat and three-seat case action previews', () => {
  it('offers the global pass-phase court step for the one-seat court before any draw', async () => {
    const { rpc, calls } = setup({ period: 0, nbVotes: 1n, drawn: [], phase: 0 });
    const quote = await queryCaseActions(p, input, rpc);
    expect(quote.actions).toEqual(['pass-phase']);
    expect(quote.draw).toMatchObject({ scope: 'court', step: 'pass-phase', from: 0, phase: 0, sortition: getAddress(sortition) });
    const result = await queryCaseActions(p, { ...input, action: 'pass-phase', blockHash: quote.blockHash }, rpc);
    expect(result).toMatchObject({ submitted: false, tx: { from: actor, to: getAddress(sortition), chainId: 31337 } });
    expect(calls).toEqual([{ to: getAddress(sortition), name: 'passPhase', args: undefined }]);
  });
  it('drives exactly the one remaining draw iteration when drawing is due', async () => {
    const { rpc, calls } = setup({ period: 0, nbVotes: 1n, drawn: [], phase: 2 });
    const quote = await queryCaseActions(p, input, rpc);
    expect(quote.actions).toEqual(['draw']);
    expect(quote.draw).toMatchObject({ scope: 'case', step: 'draw', iterations: '1' });
    const result = await queryCaseActions(p, { ...input, action: 'draw', blockHash: quote.blockHash }, rpc);
    expect(result).toMatchObject({ submitted: false, tx: { from: actor, to: core, chainId: 31337 } });
    expect(calls).toEqual([{ to: core, name: 'draw', args: [0n, 1n] }]);
  });
  it('keeps the three-seat draw lifecycle', async () => {
    expect((await queryCaseActions(p, input, setup({ nbVotes: 3n, phase: 0 }).rpc)).draw).toMatchObject({ step: 'pass-phase', from: 0 });
    expect((await queryCaseActions(p, input, setup({ nbVotes: 3n, drawn: [actor], phase: 2 }).rpc)).draw).toMatchObject({ step: 'draw', iterations: '2' });
  });
  it('keeps three-seat non-draw actions (open-appeal regression)', async () => {
    const { rpc, calls } = setup({ period: 2, nbVotes: 3n, drawn: [actor, otherJuror, actor] });
    const quote = await queryCaseActions(p, input, rpc);
    expect(quote.actions).toEqual(['open-appeal']);
    await queryCaseActions(p, { ...input, action: 'open-appeal', blockHash: quote.blockHash }, rpc);
    expect(calls).toEqual([{ to: core, name: 'passPeriod', args: [0n] }]);
  });
  it.each([0n, 2n, 4n, 5n])('rejects the unsupported seat count %s', async nbVotes => {
    await expect(queryCaseActions(p, input, setup({ nbVotes }).rpc)).rejects.toMatchObject({ code: 'case-action-not-ready' });
  });
  it('rejects a malformed proposal link and a broken reverse dispute mapping', async () => {
    await expect(queryCaseActions(p, input, setup({ linked: false }).rpc)).rejects.toMatchObject({ code: 'case-action-not-ready' });
    await expect(queryCaseActions(p, input, setup({ badReverse: true }).rpc)).rejects.toMatchObject({ code: 'case-action-not-ready' });
  });
  it.each([0, 2])('rejects impossible draw counts in period %s even outside the draw step', async period => {
    const { rpc, calls } = setup({ period, nbVotes: 1n, drawn: [actor, otherJuror], phase: 2 });
    await expect(queryCaseActions(p, input, rpc)).rejects.toMatchObject({ code: 'case-action-not-ready' });
    await expect(queryCaseActions(p, { ...input, action: period === 0 ? 'draw' : 'open-appeal' }, rpc)).rejects.toMatchObject({ code: 'case-action-not-ready' });
    expect(calls).toEqual([]);
  });
  it('reports unpinned randomness as unsupported without offering steps', async () => {
    const mismatch = await queryCaseActions(p, input, setup({ consumerMismatch: true, nbVotes: 1n }).rpc);
    expect(mismatch.draw).toMatchObject({ scope: 'court', step: 'unsupported', reason: 'randomness-unpinned' });
    expect(mismatch.actions).toEqual([]);
    const unpinned = await queryCaseActions({ ...p, drawRng: undefined }, input, setup({ nbVotes: 1n }).rpc);
    expect(unpinned.draw).toMatchObject({ step: 'unsupported', reason: 'randomness-unpinned' });
    expect(unpinned.actions).toEqual([]);
  });
});
