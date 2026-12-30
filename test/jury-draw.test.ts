import { describe, expect, it } from 'vitest';
import { keccak256, type Address, type Hex } from 'viem';
import { checkTransaction, type CheckReader, type PrivateForkBinding } from '../src/check-transaction.js';
import { buildIntent } from '../src/intents.js';
import { caseDrawStep, courtDrawStep, courtReopenStep, type CaseDrawState, type CourtDrawState } from '../src/web/jury-draw.js';
import type { Deployment } from '../src/deployments.js';

// draw-331: reviewed, permissionless jury draw steps (private mode only). Synthetic fixtures, no client, no network.
const h = (n: string) => `0x${n.repeat(64)}` as Hex;
const a = (n: string) => `0x${n.repeat(40)}` as Address;
const acct = a('1'), other = a('2'), core = a('7'), coreImpl = a('8'), sortition = a('9'), rng = a('e'), agreement = a('5');
const rngCode = '0x6080604052' as Hex, rngHash = keccak256(rngCode);
const src = { blockNumber: 100n, blockHash: h('a') }, fork = { blockNumber: 200n, blockHash: h('b') }, head = { number: 201n, hash: h('c') };
const deployment = { label: 'test-dao-fork', chainId: 31337, checkpoint: fork, sourceCheckpoint: src, collateralSpender: a('3'), tokens: {}, agreementArbitrators: [a('6')],
  contracts: { AgreementStaking: { address: a('3') }, Agreement: { address: agreement, proxy: { kernel: a('4'), appId: h('d'), implementation: a('f') } }, KeeperCore: { address: core, uupsImplementation: coreImpl } } } as unknown as Deployment;
const pf = (o: Record<string, unknown> = {}) => ({ mode: 'private', label: 'test-dao-fork', chainId: 31337, account: acct, sourceCheckpoint: src, forkCheckpoint: fork, drawRng: { address: rng, codeHash: rngHash }, ...o }) as unknown as PrivateForkBinding;
const court = (o: Partial<CourtDrawState> = {}): CourtDrawState => ({ timestamp: 1000n, phase: 0, lastPhaseChange: 900n, minStakingTime: 60n, disputesWithoutJurors: 1n, randomnessReady: false, randomnessReadyAt: 0n, ...o });
const kase = (o: Partial<CaseDrawState> = {}): CaseDrawState => ({ paused: false, pauseGraceEnd: 0n, period: 0, currentRound: 0n, drawn: 0n, nbVotes: 3n, lastPeriodChange: 800n, evidenceTime: 100n, hiddenVotes: false, ...o });

type World = { court: CourtDrawState; case: CaseDrawState; rngNow?: Address; rngAtPin?: Address; consumer?: Address; sortitionNow?: Address; code?: Hex; effects?: { before: bigint; after: bigint } };
function reader(w: World, seen: { sim?: { from: Address; to: Address; data: Hex } } = {}): CheckReader {
  const hashes: Record<string, Hex> = { '100': src.blockHash, '200': fork.blockHash, '201': head.hash };
  return {
    getChainId: async () => 31337, getBlockHash: async (n: bigint) => hashes[String(n)],
    getProxyKernel: async () => a('4'), getProxyAppId: async () => h('d'), getApp: async () => a('f'), getUupsImplementation: async () => coreImpl,
    latestBlock: async () => head, currentAgreementArbitrator: async () => a('6'),
    getCode: async (addr: Address) => addr === rng ? (w.code ?? rngCode) : '0x60',
    keeperSortition: async (n: bigint) => n === fork.blockNumber ? sortition : (w.sortitionNow ?? sortition),
    sortitionRng: async (_s: Address, n: bigint) => n === fork.blockNumber ? (w.rngAtPin ?? rng) : (w.rngNow ?? rng),
    rngConsumer: async () => w.consumer ?? sortition, checkHoneyCase: async () => undefined,
    juryDrawState: async (input: { coreId?: bigint }) => ({ court: w.court, ...(input.coreId !== undefined ? { case: w.case } : {}) }),
    simulate: async (tx: { from: Address; to: Address; data: Hex }) => { seen.sim = tx; return { success: true, gas: 90_000n, effects: w.effects ?? { before: 0n, after: 1n } }; }
  } as unknown as CheckReader;
}
const run = (intent: unknown, w: World, privateFork: PrivateForkBinding | null = pf(), from: Address = acct, seen = {}) =>
  checkTransaction({ intent, from, deployment, gasCap: 3_000_000n, reader: reader(w, seen), ...(privateFork ? { privateFork } : {}) }).then(r => r, (e: Error) => e.message);

describe('jury draw state model (read-only)', () => {
  it('global phase: staking waits for min staking time, then passes; no disputes means nothing to do', () => {
    expect(courtDrawStep(court({ timestamp: 950n }))).toEqual({ step: 'wait', scope: 'court', reason: 'min-staking-time', until: 960n });
    expect(courtDrawStep(court())).toEqual({ step: 'pass-phase', scope: 'court', from: 0 });
    expect(courtDrawStep(court({ disputesWithoutJurors: 0n }))).toMatchObject({ step: 'none', reason: 'no-disputes' });
  });
  it('generating waits for the RNG readiness view and never guesses entropy', () => {
    expect(courtDrawStep(court({ phase: 1, randomnessReadyAt: 1030n }))).toEqual({ step: 'wait', scope: 'court', reason: 'randomness', until: 1030n });
    expect(courtDrawStep(court({ phase: 1, randomnessReady: true, randomnessReadyAt: 1030n }))).toMatchObject({ step: 'wait', reason: 'randomness' });
    expect(courtDrawStep(court({ phase: 1, randomnessReady: true, randomnessReadyAt: 990n }))).toEqual({ step: 'pass-phase', scope: 'court', from: 1 });
    expect(courtDrawStep(court({ phase: 2 }))).toMatchObject({ step: 'none', reason: 'drawing' });
  });
  it('case: draw only in drawing phase, then evidence time, then start voting', () => {
    expect(caseDrawStep(court(), kase())).toMatchObject({ step: 'pass-phase', scope: 'court' });
    expect(caseDrawStep(court({ phase: 2 }), kase({ drawn: 1n }))).toEqual({ step: 'draw', scope: 'case', remaining: 2n });
    expect(caseDrawStep(court({ phase: 2 }), kase({ drawn: 1n, paused: true }))).toMatchObject({ step: 'none', reason: 'paused' });
    expect(caseDrawStep(court(), kase({ drawn: 3n, lastPeriodChange: 950n }))).toEqual({ step: 'wait', scope: 'case', reason: 'evidence-time', until: 1050n });
    expect(caseDrawStep(court(), kase({ drawn: 3n }))).toEqual({ step: 'start-voting', scope: 'case' });
    expect(caseDrawStep(court(), kase({ drawn: 3n, hiddenVotes: true }))).toMatchObject({ step: 'none', reason: 'hidden-votes' });
    expect(caseDrawStep(court(), kase({ drawn: 3n, pauseGraceEnd: 1000n }))).toMatchObject({ step: 'wait', reason: 'paused' });
    expect(caseDrawStep(court(), kase({ period: 2 }))).toMatchObject({ step: 'none', reason: 'not-evidence' });
  });
});

describe('jury draw intents', () => {
  it('encode only the reviewed calls and bound their inputs', () => {
    expect(buildIntent({ kind: 'court.passPhase', phase: '0' }, {})).toMatchObject({ contract: 'KeeperSortition', method: 'passPhase' });
    // reopen-sdk: original line asserted phase '2' throws (obsolete; preserved in evidence/original-jury-draw.test.ts:65).
    // Phase '2' is now the private-only reopen-staking intent; every other phase value is still refused.
    expect(buildIntent({ kind: 'court.passPhase', phase: '2' }, {})).toMatchObject({ contract: 'KeeperSortition', method: 'passPhase' });
    expect(() => buildIntent({ kind: 'court.passPhase', phase: '3' }, {})).toThrow();
    expect(buildIntent({ kind: 'case.draw', actionId: '9', coreId: '4', iterations: '3' }, {})).toMatchObject({ contract: 'KeeperCore', method: 'draw' });
    expect(() => buildIntent({ kind: 'case.draw', actionId: '9', coreId: '4', iterations: '0' }, {})).toThrow();
    expect(() => buildIntent({ kind: 'case.draw', actionId: '9', coreId: '4', iterations: '17' }, {})).toThrow();
    expect(buildIntent({ kind: 'case.startVoting', actionId: '9', coreId: '4' }, {})).toMatchObject({ contract: 'KeeperCore', method: 'passPeriod' });
    expect(() => buildIntent({ kind: 'case.startVoting', actionId: '9', coreId: '4', extra: 1 }, {})).toThrow();
  });
});

describe('jury draw transaction check (private mode only)', () => {
  const due0 = { court: court(), case: kase(), effects: { before: 0n, after: 1n } };
  it('passPhase from staking: authenticated sender, pinned module target, effect 0 -> 1', async () => {
    const seen: { sim?: { from: Address; to: Address } } = {};
    const r = await run({ kind: 'court.passPhase', phase: '0' }, due0, pf(), acct, seen);
    expect(r).toMatchObject({ from: acct, to: sortition, contract: 'KeeperSortition', method: 'passPhase', keeperSortition: sortition, simulation: { blockHash: head.hash, status: 'success' } });
    expect(seen.sim).toMatchObject({ from: acct, to: sortition });
  });
  it('passPhase from generating only when randomness is ready', async () => {
    expect(await run({ kind: 'court.passPhase', phase: '1' }, { ...due0, court: court({ phase: 1, randomnessReadyAt: 1030n }) })).toBe('Jury draw step is not due: waiting for randomness.');
    expect(await run({ kind: 'court.passPhase', phase: '1' }, { ...due0, court: court({ phase: 1, randomnessReady: true, randomnessReadyAt: 990n }), effects: { before: 1n, after: 2n } })).toMatchObject({ method: 'passPhase' });
    expect(await run({ kind: 'court.passPhase', phase: '1' }, due0)).toBe('Jury draw step is not due: pass-phase.');
  });
  it('draw and start voting target the verified core for that case', async () => {
    const drawing = { court: court({ phase: 2 }), case: kase({ drawn: 1n }), effects: { before: 1n, after: 3n } };
    expect(await run({ kind: 'case.draw', actionId: '9', coreId: '4', iterations: '2' }, drawing)).toMatchObject({ to: core, method: 'draw', keeperSortition: sortition });
    expect(await run({ kind: 'case.draw', actionId: '9', coreId: '4', iterations: '1' }, drawing)).toMatch(/Expected effect mismatch for case.draw/);
    expect(await run({ kind: 'case.draw', actionId: '9', coreId: '4', iterations: '2' }, { ...drawing, court: court() })).toBe('Jury draw step is not due: pass-phase.');
    const drawn = { court: court(), case: kase({ drawn: 3n }), effects: { before: 0n, after: 2n } };
    expect(await run({ kind: 'case.startVoting', actionId: '9', coreId: '4' }, drawn)).toMatchObject({ to: core, method: 'passPeriod' });
    expect(await run({ kind: 'case.startVoting', actionId: '9', coreId: '4' }, { ...drawn, effects: { before: 0n, after: 1n } })).toMatch(/Expected effect mismatch/);
    expect(await run({ kind: 'case.startVoting', actionId: '9', coreId: '4' }, { ...drawn, case: kase({ drawn: 3n, lastPeriodChange: 950n }) })).toBe('Jury draw step is not due: waiting for evidence-time.');
    expect(await run({ kind: 'case.startVoting', actionId: '9', coreId: '4' }, { ...drawn, case: kase({ drawn: 2n }) })).toBe('Jury draw step is not due: pass-phase.');
  });
  it('is refused outside private mode and for any other actor', async () => {
    expect(await run({ kind: 'court.passPhase', phase: '0' }, due0, null)).toBe('Signing requires a validated local fork or test DAO.');
    expect(await run({ kind: 'court.passPhase', phase: '0' }, due0, pf(), other)).toBe('Signing requires a validated local fork or test DAO.');
  });
  it('refuses unsupported, changed or unpinned randomness', async () => {
    const msg = 'Jury draw randomness is not a supported pinned source.';
    expect(await run({ kind: 'court.passPhase', phase: '0' }, due0, pf({ drawRng: undefined }))).toBe(msg);
    expect(await run({ kind: 'court.passPhase', phase: '0' }, due0, pf({ drawRng: { address: rng, codeHash: '0x00' } }))).toBe(msg);
    expect(await run({ kind: 'court.passPhase', phase: '0' }, { ...due0, rngNow: a('d') })).toBe('Jury draw randomness source changed.');
    expect(await run({ kind: 'court.passPhase', phase: '0' }, { ...due0, rngAtPin: a('d') })).toBe('Jury draw randomness source changed.');
    expect(await run({ kind: 'court.passPhase', phase: '0' }, { ...due0, code: '0x6000' })).toBe('Jury draw randomness code does not match the pinned source.');
    expect(await run({ kind: 'court.passPhase', phase: '0' }, { ...due0, consumer: other })).toBe('Jury draw randomness consumer mismatch.');
    expect(await run({ kind: 'court.passPhase', phase: '0' }, { ...due0, sortitionNow: a('d') })).toBe('Keeper module mismatch.');
  });
});

// reopen-staking: private-only drawing -> staking after ALL draws, via the existing court.passPhase from phase '2'.
describe('reopen-staking court step (dedicated helper, no timeout branch)', () => {
  it('is due only at exact phase 2 with zero outstanding draws', () => {
    expect(courtReopenStep(court({ phase: 2, disputesWithoutJurors: 0n }))).toEqual({ step: 'reopen-staking', scope: 'court', from: 2 });
    expect(courtReopenStep(court({ phase: 2, disputesWithoutJurors: 1n }))).toEqual({ step: 'none', scope: 'court', reason: 'draws-outstanding' });
    // Queued draws long after any drawing timeout still refuse: the helper never reads time.
    expect(courtReopenStep(court({ phase: 2, disputesWithoutJurors: 3n, lastPhaseChange: 0n, timestamp: 10n ** 12n }))).toMatchObject({ step: 'none', reason: 'draws-outstanding' });
    expect(courtReopenStep(court({ phase: 0, disputesWithoutJurors: 0n }))).toMatchObject({ step: 'none', reason: 'not-drawing' });
    expect(courtReopenStep(court({ phase: 1, disputesWithoutJurors: 0n }))).toMatchObject({ step: 'none', reason: 'not-drawing' });
    expect(courtReopenStep(court({ phase: 3, disputesWithoutJurors: 0n }))).toMatchObject({ step: 'none', reason: 'unknown-phase' });
    expect(courtReopenStep({ phase: 2 } as CourtDrawState)).toMatchObject({ step: 'none', reason: 'draws-outstanding' });
    expect(courtReopenStep({ disputesWithoutJurors: 0n } as CourtDrawState)).toMatchObject({ step: 'none', reason: 'unknown-phase' });
  });
  it('leaves the ordinary court and case steps unchanged (never offered from a case, never displaces drawing or voting)', () => {
    const idle = court({ phase: 2, disputesWithoutJurors: 0n });
    expect(courtDrawStep(idle)).toEqual({ step: 'none', scope: 'court', reason: 'drawing' });
    expect(caseDrawStep(idle, kase({ drawn: 1n }))).toEqual({ step: 'draw', scope: 'case', remaining: 2n });
    expect(caseDrawStep(idle, kase({ drawn: 3n }))).toEqual({ step: 'start-voting', scope: 'case' });
    for (const c of [idle, court({ phase: 2 }), court(), court({ phase: 1, disputesWithoutJurors: 0n })])
      for (const d of [kase(), kase({ drawn: 3n }), kase({ period: 2 }), kase({ drawn: 3n, hiddenVotes: true }), kase({ paused: true })])
        expect(caseDrawStep(c, d).step).not.toBe('reopen-staking');
  });
});

describe('reopen-staking transaction check (private mode only)', () => {
  const idle = { court: court({ phase: 2, disputesWithoutJurors: 0n }), case: kase(), effects: { before: 2n, after: 0n } };
  const reopen = { kind: 'court.passPhase', phase: '2' };
  it('passes the same no-arg passPhase to the pinned module with zero value and an exact 2 -> 0 effect', async () => {
    const seen: { sim?: { from: Address; to: Address; data: Hex; value?: bigint } } = {};
    const r = await run(reopen, idle, pf(), acct, seen);
    expect(r).toMatchObject({ from: acct, to: sortition, value: '0', contract: 'KeeperSortition', method: 'passPhase', keeperSortition: sortition, intent: reopen });
    expect(typeof r === 'string' ? '' : r.data).toBe(buildIntent({ kind: 'court.passPhase', phase: '0' }, {}).data);
    expect(seen.sim).toMatchObject({ from: acct, to: sortition, value: 0n });
  });
  it('refuses queued draws, even long after the drawing timeout, and every other phase', async () => {
    expect(await run(reopen, { ...idle, court: court({ phase: 2, disputesWithoutJurors: 1n, lastPhaseChange: 0n, timestamp: 10n ** 12n }) })).toBe('Jury draw step is not due: draws-outstanding.');
    expect(await run(reopen, { ...idle, court: court({ phase: 0, disputesWithoutJurors: 0n }) })).toBe('Jury draw step is not due: not-drawing.');
    expect(await run(reopen, { ...idle, court: court({ phase: 1, disputesWithoutJurors: 0n, randomnessReady: true, randomnessReadyAt: 990n }) })).toBe('Jury draw step is not due: not-drawing.');
    expect(await run(reopen, { ...idle, court: court({ phase: 4, disputesWithoutJurors: 0n }) })).toBe('Jury draw step is not due: unknown-phase.');
    expect(typeof await run({ kind: 'court.passPhase' }, idle)).toBe('string');
    expect(typeof await run({ kind: 'court.passPhase', phase: '3' }, idle)).toBe('string');
  });
  it('keeps phase 0 and 1 behaviour: a fully drawn court is not passable as 0 or 1', async () => {
    expect(await run({ kind: 'court.passPhase', phase: '0' }, idle)).toBe('Jury draw step is not due: drawing.');
    expect(await run({ kind: 'court.passPhase', phase: '1' }, idle)).toBe('Jury draw step is not due: drawing.');
    expect(await run({ kind: 'court.passPhase', phase: '0' }, { ...idle, court: court() , effects: { before: 0n, after: 1n } })).toMatchObject({ method: 'passPhase' });
    expect(await run({ kind: 'court.passPhase', phase: '0' }, { ...idle, court: court() , effects: { before: 2n, after: 0n } })).toMatch(/Expected effect mismatch for court.passPhase/);
  });
  it('refuses a wrong simulation effect', async () => {
    for (const effects of [{ before: 2n, after: 1n }, { before: 2n, after: 2n }, { before: 1n, after: 0n }, { before: 2n, after: 3n }, { before: 0n, after: 0n }])
      expect(await run(reopen, { ...idle, effects })).toBe(`Expected effect mismatch for court.passPhase: before ${effects.before}, after ${effects.after}.`);
  });
  it('stays closed with trust off: public mode, other actor, unpinned or changed randomness, module change', async () => {
    expect(await run(reopen, idle, null)).toBe('Signing requires a validated local fork or test DAO.');
    expect(await run(reopen, idle, pf(), other)).toBe('Signing requires a validated local fork or test DAO.');
    expect(await run(reopen, idle, pf({ drawRng: undefined }))).toBe('Jury draw randomness is not a supported pinned source.');
    expect(await run(reopen, { ...idle, rngNow: a('d') })).toBe('Jury draw randomness source changed.');
    expect(await run(reopen, { ...idle, code: '0x6000' })).toBe('Jury draw randomness code does not match the pinned source.');
    expect(await run(reopen, { ...idle, consumer: other })).toBe('Jury draw randomness consumer mismatch.');
    expect(await run(reopen, { ...idle, sortitionNow: a('d') })).toBe('Keeper module mismatch.');
  });
  it('case draw steps stay independent of reopen-staking', async () => {
    expect(await run({ kind: 'case.draw', actionId: '9', coreId: '4', iterations: '2' }, { ...idle, case: kase({ drawn: 3n }) })).toBe('Jury draw step is not due: start-voting.');
    expect(await run({ kind: 'case.startVoting', actionId: '9', coreId: '4' }, { ...idle, case: kase({ drawn: 3n }), effects: { before: 0n, after: 2n } })).toMatchObject({ method: 'passPeriod', to: core });
  });
});
