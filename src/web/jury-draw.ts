/** Read-only model of the jury draw path for one Keeper dispute (vendored KlerosCore/SortitionModule semantics).
 * Court scope: SortitionModule.passPhase is global and permissionless (staking -> generating -> drawing).
 * Case scope: KlerosCore.draw and passPeriod (evidence -> vote) act on one dispute.
 * Randomness is never requested or received by a member: passPhase makes those consumer calls itself.
 * The model never forces a step, changes time or guesses entropy; it only says which ordinary call is due or what it waits for. */

/** Global sortition state read at one pinned block. */
export type CourtDrawState = {
  timestamp: bigint;
  phase: number; // 0 staking, 1 generating, 2 drawing
  lastPhaseChange: bigint;
  minStakingTime: bigint;
  disputesWithoutJurors: bigint;
  /** BlockhashRNG.isRandomnessReady() / getRandomnessReadyTimestamp() at the same block. */
  randomnessReady: boolean;
  randomnessReadyAt: bigint;
};
/** One Keeper dispute read at the same block. */
export type CaseDrawState = {
  paused: boolean;
  pauseGraceEnd: bigint;
  period: number; // 0 evidence, 1 commit, 2 vote, 3 appeal, 4 execution
  currentRound: bigint;
  drawn: bigint;
  nbVotes: bigint;
  lastPeriodChange: bigint;
  evidenceTime: bigint; // timesPerPeriod[0] of the round's court params
  hiddenVotes: boolean;
};
export type WaitReason = 'min-staking-time' | 'randomness' | 'evidence-time' | 'paused';
export type DrawStep =
  | { step: 'pass-phase'; scope: 'court'; from: 0 | 1 }
  | { step: 'draw'; scope: 'case'; remaining: bigint }
  | { step: 'start-voting'; scope: 'case' }
  | { step: 'wait'; scope: 'court' | 'case'; reason: WaitReason; until?: bigint }
  | { step: 'none'; scope: 'court' | 'case'; reason: 'no-disputes' | 'drawing' | 'unknown-phase' | 'not-evidence' | 'hidden-votes' | 'paused' | 'inconsistent' };

/** The next ordinary global phase step. Drawing -> staking is deliberately not offered here. */
export function courtDrawStep(c: CourtDrawState): DrawStep {
  if (c.phase === 0) {
    if (c.disputesWithoutJurors === 0n) return { step: 'none', scope: 'court', reason: 'no-disputes' };
    if (c.timestamp - c.lastPhaseChange < c.minStakingTime) return { step: 'wait', scope: 'court', reason: 'min-staking-time', until: c.lastPhaseChange + c.minStakingTime };
    return { step: 'pass-phase', scope: 'court', from: 0 };
  }
  if (c.phase === 1) {
    if (!c.randomnessReady || c.randomnessReadyAt === 0n || c.timestamp < c.randomnessReadyAt) return { step: 'wait', scope: 'court', reason: 'randomness', ...(c.randomnessReadyAt ? { until: c.randomnessReadyAt } : {}) };
    return { step: 'pass-phase', scope: 'court', from: 1 };
  }
  return { step: 'none', scope: 'court', reason: c.phase === 2 ? 'drawing' : 'unknown-phase' };
}

/** The next ordinary step that moves one dispute from evidence to vote. */
export function caseDrawStep(c: CourtDrawState, d: CaseDrawState): DrawStep {
  if (d.period !== 0) return { step: 'none', scope: 'case', reason: 'not-evidence' };
  if (d.nbVotes === 0n || d.drawn > d.nbVotes) return { step: 'none', scope: 'case', reason: 'inconsistent' };
  if (d.drawn < d.nbVotes) {
    if (d.paused) return { step: 'none', scope: 'case', reason: 'paused' };
    if (c.phase === 2) return { step: 'draw', scope: 'case', remaining: d.nbVotes - d.drawn };
    return courtDrawStep(c);
  }
  if (d.hiddenVotes) return { step: 'none', scope: 'case', reason: 'hidden-votes' };
  if (d.paused) return { step: 'none', scope: 'case', reason: 'paused' };
  if (c.timestamp <= d.pauseGraceEnd) return { step: 'wait', scope: 'case', reason: 'paused', until: d.pauseGraceEnd + 1n };
  if (d.currentRound === 0n && c.timestamp - d.lastPeriodChange < d.evidenceTime) return { step: 'wait', scope: 'case', reason: 'evidence-time', until: d.lastPeriodChange + d.evidenceTime };
  return { step: 'start-voting', scope: 'case' };
}

/** Court reopen-staking step after ALL draws (drawing -> staking) through the same permissionless
 * SortitionModule.passPhase (vendored SortitionModule.sol:236-241). Offered only at exactly phase 2 with zero disputesWithoutJurors.
 * There is deliberately no maxDrawingTime branch: outstanding draws refuse however long ago the phase changed.
 * Separate from courtDrawStep/caseDrawStep: it is never offered from a case and never displaces drawing or voting. */
export type ReopenStep = { step: 'reopen-staking'; scope: 'court'; from: 2 } | { step: 'none'; scope: 'court'; reason: 'not-drawing' | 'draws-outstanding' | 'unknown-phase' };
export function courtReopenStep(c: Pick<CourtDrawState, 'phase' | 'disputesWithoutJurors'>): ReopenStep {
  if (c.phase === 0 || c.phase === 1) return { step: 'none', scope: 'court', reason: 'not-drawing' };
  if (c.phase !== 2) return { step: 'none', scope: 'court', reason: 'unknown-phase' };
  if (typeof c.disputesWithoutJurors !== 'bigint' || c.disputesWithoutJurors !== 0n) return { step: 'none', scope: 'court', reason: 'draws-outstanding' };
  return { step: 'reopen-staking', scope: 'court', from: 2 };
}
