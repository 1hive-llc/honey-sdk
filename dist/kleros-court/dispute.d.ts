import type { DisputeCommand } from './commands.js';
import { type Snapshot } from './snapshot.js';
export declare function planDispute(s: Snapshot, r: DisputeCommand): {
    juror: `0x${string}`;
    seats: {
        voteId: string;
        voted: boolean;
        choice: string | null;
    }[];
    caseContext: {
        settingId: string;
        submitter: `0x${string}`;
        challenger: `0x${string}`;
        actionContext: `0x${string}`;
        challengeContext: `0x${string}`;
    };
    ids: {
        actionId: string;
        challengeId: string;
        agreementDisputeId: string;
        coreDisputeId: string;
        courtId: string;
        roundId: string;
        app: `0x${string}`;
        appActionId: string;
    };
    period: "vote" | "evidence" | "commit" | "appeal" | "execution";
    hiddenVotes: boolean;
    roundFeeRaw: string;
    honeyAtStakePerSeatRaw: string;
} | {
    preview: import("../onehive/schemas.js").TxPreview;
    ids: {
        actionId: string;
        challengeId: string;
        agreementDisputeId: string;
        coreDisputeId: string;
        courtId: string;
        roundId: string;
        app: `0x${string}`;
        appActionId: string;
    };
    period: "vote" | "evidence" | "commit" | "appeal" | "execution";
    hiddenVotes: boolean;
    roundFeeRaw: string;
    honeyAtStakePerSeatRaw: string;
} | {
    remainingIterations: string;
    preview: import("../onehive/schemas.js").TxPreview;
    ids: {
        actionId: string;
        challengeId: string;
        agreementDisputeId: string;
        coreDisputeId: string;
        courtId: string;
        roundId: string;
        app: `0x${string}`;
        appActionId: string;
    };
    period: "vote" | "evidence" | "commit" | "appeal" | "execution";
    hiddenVotes: boolean;
    roundFeeRaw: string;
    honeyAtStakePerSeatRaw: string;
} | {
    coreRuling: string;
    tied: boolean;
    overridden: boolean;
    expectedAgreementRuling: string;
    preview: import("../onehive/schemas.js").TxPreview;
    ids: {
        actionId: string;
        challengeId: string;
        agreementDisputeId: string;
        coreDisputeId: string;
        courtId: string;
        roundId: string;
        app: `0x${string}`;
        appActionId: string;
    };
    period: "vote" | "evidence" | "commit" | "appeal" | "execution";
    hiddenVotes: boolean;
    roundFeeRaw: string;
    honeyAtStakePerSeatRaw: string;
} | {
    roundCount: string;
    stage: string;
    savedSetting: {
        id: string;
        arbitrator: `0x${string}`;
    };
    agreement: `0x${string}`;
    coreRuling: string | null;
    challengeState: string;
    actionClosed: boolean;
    adapterFinalised: boolean;
    adapterRuling: string | null;
    appliedAgreementRuling: string | null;
    collateralToken: `0x${string}`;
    actionCollateralRaw: string;
    challengeCollateralRaw: string;
    submitterFeeToken: `0x${string}`;
    submitterFeeRaw: string;
    challengerFeeToken: `0x${string}`;
    challengerFeeRaw: string;
    ids: {
        actionId: string;
        challengeId: string;
        agreementDisputeId: string;
        coreDisputeId: string;
        courtId: string;
        roundId: string;
        app: `0x${string}`;
        appActionId: string;
    };
    period: "vote" | "evidence" | "commit" | "appeal" | "execution";
    hiddenVotes: boolean;
    roundFeeRaw: string;
    honeyAtStakePerSeatRaw: string;
} | {
    preview: import("../onehive/schemas.js").TxPreview;
    savedSetting: {
        id: string;
        arbitrator: `0x${string}`;
    };
    agreement: `0x${string}`;
    coreRuling: string | null;
    challengeState: string;
    actionClosed: boolean;
    adapterFinalised: boolean;
    adapterRuling: string | null;
    appliedAgreementRuling: string | null;
    collateralToken: `0x${string}`;
    actionCollateralRaw: string;
    challengeCollateralRaw: string;
    submitterFeeToken: `0x${string}`;
    submitterFeeRaw: string;
    challengerFeeToken: `0x${string}`;
    challengerFeeRaw: string;
    ids: {
        actionId: string;
        challengeId: string;
        agreementDisputeId: string;
        coreDisputeId: string;
        courtId: string;
        roundId: string;
        app: `0x${string}`;
        appActionId: string;
    };
    period: "vote" | "evidence" | "commit" | "appeal" | "execution";
    hiddenVotes: boolean;
    roundFeeRaw: string;
    honeyAtStakePerSeatRaw: string;
};
