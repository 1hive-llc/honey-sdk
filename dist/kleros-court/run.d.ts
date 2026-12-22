import { type Command } from './commands.js';
import { Snapshot } from './snapshot.js';
export declare function planCourtCommand(r: Command, s: Snapshot): import("../onehive/schemas.js").OneHiveToolResult<{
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
    block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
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
    block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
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
    block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
} | {
    preview: import("../onehive/schemas.js").TxPreview;
    delivery?: never;
    previousStakeRaw?: never;
    totalLockedRaw?: never;
    block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
} | {
    delivery: string;
    previousStakeRaw: string;
    totalLockedRaw: string;
    preview: import("../onehive/schemas.js").TxPreview;
    block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
} | {
    amountRaw: string;
    preview: import("../onehive/schemas.js").TxPreview;
    rng?: never;
    block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
} | {
    rng: `0x${string}` | null;
    preview: import("../onehive/schemas.js").TxPreview;
    amountRaw?: never;
    block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
}>;
export declare function runCourtCommand(input: unknown, snapshot: unknown): import("../onehive/schemas.js").OneHiveToolResult<{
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
    block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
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
    block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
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
    block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
} | {
    preview: import("../onehive/schemas.js").TxPreview;
    delivery?: never;
    previousStakeRaw?: never;
    totalLockedRaw?: never;
    block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
} | {
    delivery: string;
    previousStakeRaw: string;
    totalLockedRaw: string;
    preview: import("../onehive/schemas.js").TxPreview;
    block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
} | {
    amountRaw: string;
    preview: import("../onehive/schemas.js").TxPreview;
    rng?: never;
    block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
} | {
    rng: `0x${string}` | null;
    preview: import("../onehive/schemas.js").TxPreview;
    amountRaw?: never;
    block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
}>;
