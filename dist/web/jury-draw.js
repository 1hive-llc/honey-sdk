/** Read-only model of the jury draw path for one Keeper dispute (vendored KlerosCore/SortitionModule semantics).
 * Court scope: SortitionModule.passPhase is global and permissionless (staking -> generating -> drawing).
 * Case scope: KlerosCore.draw and passPeriod (evidence -> vote) act on one dispute.
 * Randomness is never requested or received by a member: passPhase makes those consumer calls itself.
 * The model never forces a step, changes time or guesses entropy; it only says which ordinary call is due or what it waits for. */
/** The next ordinary global phase step. Drawing -> staking is deliberately not offered here. */
export function courtDrawStep(c) {
    if (c.phase === 0) {
        if (c.disputesWithoutJurors === 0n)
            return { step: 'none', scope: 'court', reason: 'no-disputes' };
        if (c.timestamp - c.lastPhaseChange < c.minStakingTime)
            return { step: 'wait', scope: 'court', reason: 'min-staking-time', until: c.lastPhaseChange + c.minStakingTime };
        return { step: 'pass-phase', scope: 'court', from: 0 };
    }
    if (c.phase === 1) {
        if (!c.randomnessReady || c.randomnessReadyAt === 0n || c.timestamp < c.randomnessReadyAt)
            return { step: 'wait', scope: 'court', reason: 'randomness', ...(c.randomnessReadyAt ? { until: c.randomnessReadyAt } : {}) };
        return { step: 'pass-phase', scope: 'court', from: 1 };
    }
    return { step: 'none', scope: 'court', reason: c.phase === 2 ? 'drawing' : 'unknown-phase' };
}
/** The next ordinary step that moves one dispute from evidence to vote. */
export function caseDrawStep(c, d) {
    if (d.period !== 0)
        return { step: 'none', scope: 'case', reason: 'not-evidence' };
    if (d.nbVotes === 0n || d.drawn > d.nbVotes)
        return { step: 'none', scope: 'case', reason: 'inconsistent' };
    if (d.drawn < d.nbVotes) {
        if (d.paused)
            return { step: 'none', scope: 'case', reason: 'paused' };
        if (c.phase === 2)
            return { step: 'draw', scope: 'case', remaining: d.nbVotes - d.drawn };
        return courtDrawStep(c);
    }
    if (d.hiddenVotes)
        return { step: 'none', scope: 'case', reason: 'hidden-votes' };
    if (d.paused)
        return { step: 'none', scope: 'case', reason: 'paused' };
    if (c.timestamp <= d.pauseGraceEnd)
        return { step: 'wait', scope: 'case', reason: 'paused', until: d.pauseGraceEnd + 1n };
    if (d.currentRound === 0n && c.timestamp - d.lastPeriodChange < d.evidenceTime)
        return { step: 'wait', scope: 'case', reason: 'evidence-time', until: d.lastPeriodChange + d.evidenceTime };
    return { step: 'start-voting', scope: 'case' };
}
export function courtReopenStep(c) {
    if (c.phase === 0 || c.phase === 1)
        return { step: 'none', scope: 'court', reason: 'not-drawing' };
    if (c.phase !== 2)
        return { step: 'none', scope: 'court', reason: 'unknown-phase' };
    if (typeof c.disputesWithoutJurors !== 'bigint' || c.disputesWithoutJurors !== 0n)
        return { step: 'none', scope: 'court', reason: 'draws-outstanding' };
    return { step: 'reopen-staking', scope: 'court', from: 2 };
}
