export declare const profileActions: readonly ["decision.voteRepresentative", "conviction.stake", "conviction.withdraw", "conviction.withdrawAll", "agreement.sign", "decision.newVote", "conviction.addProposal", "conviction.addSignalingProposal", "agreement.challenge", "agreement.dispute", "agreement.settle", "agreement.evidence", "agreement.close"];
export type ProfileAction = typeof profileActions[number];
export type Mode = 'auto' | 'confirm';
export type Profile = {
    actions: Partial<Record<ProfileAction, Mode>>;
    limits: {
        perProposalBps: number;
        totalStakeBps: number;
        dailyMovementBps: number;
        maxFundingHny: string;
        collateralBps: number;
        openProposals: number;
        openChallenges: number;
        transactionsPerDay: number;
        gasBalanceWei: string;
    };
    principals: string[];
    agreementSetting: string | null;
};
export declare function profilePreset(name: 'Observer' | 'Voter' | 'Curator' | 'Participant'): Profile;
export declare function validateProfile(value: unknown): asserts value is Profile;
export type ProfileInputs = {
    principal?: string;
    agreementSetting?: string;
    fundingHnyWei?: bigint;
    perProposalBps: number;
    totalStakeBps: number;
    dailyMovementBps: number;
    collateralBps: number;
    openProposals: number;
    openChallenges: number;
    transactionsPerDay: number;
    gasBalanceWei: bigint;
    approvalFor?: ProfileAction;
    approvalAmount?: bigint;
    requiredCollateralAmount?: bigint;
    pinnedSpenderMatches?: boolean;
    bundledWithAction?: boolean;
};
/** Fixed restrictions apply independently of configurable profiles. */
export declare function fixedHotAllowed(intent: {
    kind: string;
    funding?: unknown;
    amount?: unknown;
    executionScript?: unknown;
}): boolean;
/** Returns the required hot-key mode, or human when any required evidence or rule fails. */
export declare function allowed(intent: {
    kind: string;
    executionScript?: unknown;
    amount?: unknown;
    funding?: unknown;
    principal?: unknown;
    settingId?: unknown;
}, profile: unknown, inputs: ProfileInputs): Mode | 'human';
