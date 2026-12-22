import { type Kind, type Profile } from './profile.js';
import type { StakeDeps } from './stake.js';
export declare const appealReadAbi: readonly [{
    readonly name: "appealPeriod";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }, {
        readonly type: "uint256";
    }];
}, {
    readonly name: "getFundedChoices";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256[]";
    }];
}, {
    readonly name: "WINNER_STAKE_MULTIPLIER";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "LOSER_STAKE_MULTIPLIER";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "LOSER_APPEAL_PERIOD_MULTIPLIER";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "getDisputeFeeToken";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "appealCostInFeeToken";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "getCourtAndDisputeKitJumps";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "uint96";
    }, {
        readonly type: "uint256";
    }, {
        readonly type: "uint256";
    }, {
        readonly type: "bool";
    }, {
        readonly type: "bool";
    }];
}];
export type AppealWindowInput = {
    kind: Kind;
    id: string;
};
export declare function queryAppealWindow(p: Profile, input: AppealWindowInput, rpc: StakeDeps): Promise<{
    kind: Kind;
    id: string;
    block: string;
    roundId: string;
    observedAt: string;
    start: string;
    end: string;
    paused: boolean;
    preliminaryChoice: string;
    tied: boolean;
    feeAsset: "HNY" | null;
    baseCostRaw: string | null;
    choices: {
        choice: "0" | "1" | "2";
        cutoff: string | null;
        funded: boolean;
        open: boolean | null;
        targetRaw: string | null;
    }[];
}>;
