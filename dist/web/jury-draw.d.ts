/** Read-only model of the jury draw path for one Keeper dispute (vendored KlerosCore/SortitionModule semantics).
 * Court scope: SortitionModule.passPhase is global and permissionless (staking -> generating -> drawing).
 * Case scope: KlerosCore.draw and passPeriod (evidence -> vote) act on one dispute.
 * Randomness is never requested or received by a member: passPhase makes those consumer calls itself.
 * The model never forces a step, changes time or guesses entropy; it only says which ordinary call is due or what it waits for. */
/** Global sortition state read at one pinned block. */
export type CourtDrawState = {
    timestamp: bigint;
    phase: number;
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
    period: number;
    currentRound: bigint;
    drawn: bigint;
    nbVotes: bigint;
    lastPeriodChange: bigint;
    evidenceTime: bigint;
    hiddenVotes: boolean;
};
export type WaitReason = 'min-staking-time' | 'randomness' | 'evidence-time' | 'paused';
export type DrawStep = {
    step: 'pass-phase';
    scope: 'court';
    from: 0 | 1;
} | {
    step: 'draw';
    scope: 'case';
    remaining: bigint;
} | {
    step: 'start-voting';
    scope: 'case';
} | {
    step: 'wait';
    scope: 'court' | 'case';
    reason: WaitReason;
    until?: bigint;
} | {
    step: 'none';
    scope: 'court' | 'case';
    reason: 'no-disputes' | 'drawing' | 'unknown-phase' | 'not-evidence' | 'hidden-votes' | 'paused' | 'inconsistent';
};
/** The next ordinary global phase step. Drawing -> staking is deliberately not offered here. */
export declare function courtDrawStep(c: CourtDrawState): DrawStep;
/** The next ordinary step that moves one dispute from evidence to vote. */
export declare function caseDrawStep(c: CourtDrawState, d: CaseDrawState): DrawStep;
/** Court reopen-staking step after ALL draws (drawing -> staking) through the same permissionless
 * SortitionModule.passPhase (vendored SortitionModule.sol:236-241). Offered only at exactly phase 2 with zero disputesWithoutJurors.
 * There is deliberately no maxDrawingTime branch: outstanding draws refuse however long ago the phase changed.
 * Separate from courtDrawStep/caseDrawStep: it is never offered from a case and never displaces drawing or voting. */
export type ReopenStep = {
    step: 'reopen-staking';
    scope: 'court';
    from: 2;
} | {
    step: 'none';
    scope: 'court';
    reason: 'not-drawing' | 'draws-outstanding' | 'unknown-phase';
};
export declare function courtReopenStep(c: Pick<CourtDrawState, 'phase' | 'disputesWithoutJurors'>): ReopenStep;
