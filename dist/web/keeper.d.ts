import { type Address, type Hex } from 'viem';
import type { ChainClient } from '../onehive/clients/chain.js';
import type { observeJury } from './jury.js';
import { type Profile } from './profile.js';
import type { StakeDeps } from './stake.js';
type Reader = Pick<ChainClient, 'readContract'>;
/** Hidden-votes answer at one block hash, for stake previews. */
export declare function hiddenVotesAtBlock(rpc: StakeDeps, core: Address, court: bigint, hash: Hex): Promise<boolean | null>;
/** Group settings every Keeper page needs, read at one block. */
export declare function readKeeperGroup(p: Profile, client: Reader): Promise<{
    core: `0x${string}`;
    module: `0x${string}`;
    court: bigint;
    eligibility: `0x${string}`;
    first: bigint;
    last: bigint;
    view: {
        token: {
            symbol: string;
            decimals: number;
        };
        minimumStakeRaw: string;
        heldPerSeatRaw: string;
        hiddenVotes: boolean | null;
        stakingOpen: boolean;
        totalStakedRaw: string;
        maxStakePerJurorRaw: string;
        maxTotalStakedRaw: string;
        waitingChanges: string;
    };
}>;
/** One member's standing in the Keeper group. */
export declare function readKeeperStanding(p: Profile, client: Reader, group: Awaited<ReturnType<typeof readKeeperGroup>>, input: Address): Promise<{
    account: `0x${string}`;
    eligible: boolean;
    stakeRaw: string;
    heldRaw: string;
    depositedRaw: string;
    balanceRaw: string;
    queuedStakeRaw: string[] | null;
    collectRaw: string;
}>;
type JuryView = Awaited<ReturnType<typeof observeJury>>;
/** What one case means for one Keeper: seats, held amount, tally, and the result once settled. */
export declare function readKeeperCase(client: Reader, view: JuryView): Promise<{
    coreId: string;
    periodIndex: number;
    periodStartedAt: string;
    repartitions: string;
    heldPerSeatRaw: string;
    tally: {
        refuse: string;
        challenger: string;
        submitter: string;
    } | null;
    ruling: {
        choice: string;
        tied: boolean;
    } | null;
    settled: boolean;
    result: {
        returnedRaw: string;
        lossSeats: number;
        removed: boolean;
    } | null;
}>;
export declare const keeperPeriodEvent: {
    readonly name: "NewPeriod";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "_disputeID";
        readonly indexed: true;
    }, {
        readonly type: "uint8";
        readonly name: "_period";
    }];
};
export declare const keeperVoteEvent: {
    readonly name: "VoteCast";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "_coreDisputeID";
        readonly indexed: true;
    }, {
        readonly type: "address";
        readonly name: "_juror";
        readonly indexed: true;
    }, {
        readonly type: "uint256[]";
        readonly name: "_voteIDs";
    }, {
        readonly type: "uint256";
        readonly name: "_choice";
        readonly indexed: true;
    }, {
        readonly type: "string";
        readonly name: "_justification";
    }];
};
export declare const keeperRewardEvent: {
    readonly name: "JurorRewardPenalty";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "_account";
        readonly indexed: true;
    }, {
        readonly type: "uint256";
        readonly name: "_disputeID";
        readonly indexed: true;
    }, {
        readonly type: "uint256";
        readonly name: "_roundID";
        readonly indexed: true;
    }, {
        readonly type: "uint256";
        readonly name: "_degreeOfCoherencyPnk";
    }, {
        readonly type: "uint256";
        readonly name: "_degreeOfCoherencyFee";
    }, {
        readonly type: "int256";
        readonly name: "_amountPnk";
    }, {
        readonly type: "int256";
        readonly name: "_amountFee";
    }, {
        readonly type: "address";
        readonly name: "_feeToken";
    }];
};
export declare const keeperStakeEvent: {
    readonly name: "StakeSet";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "_address";
        readonly indexed: true;
    }, {
        readonly type: "uint256";
        readonly name: "_courtID";
    }, {
        readonly type: "uint256";
        readonly name: "_amount";
    }, {
        readonly type: "uint256";
        readonly name: "_amountAllCourts";
    }];
};
export declare const keeperTransferEvent: {
    readonly name: "Transfer";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "from";
        readonly indexed: true;
    }, {
        readonly type: "address";
        readonly name: "to";
        readonly indexed: true;
    }, {
        readonly type: "uint256";
        readonly name: "value";
    }];
};
export type KeeperAction = {
    account: Address;
    action: 'collect' | 'apply-waiting' | 'reopen-staking';
    blockHash?: Hex | undefined;
};
/** Block-pinned discovery of the court reopen-staking step for the Keeper page. Never offered from a case. */
export declare function discoverKeeperReopen(p: Profile, input: {
    account: Address;
    blockHash?: Hex | undefined;
}, rpc: StakeDeps): Promise<{
    reason?: "unknown-phase" | "not-drawing" | "draws-outstanding";
    action: "reopen-staking";
    block: string;
    blockHash: `0x${string}`;
    module: `0x${string}`;
    phase: number;
    disputesWithoutJurors: string;
    available: boolean;
}>;
/** Block-pinned previews for the Keeper module calls. Targets come from the bound Keeper core. One call per preview, never batched. */
export declare function queryKeeperAction(p: Profile, input: KeeperAction, rpc: StakeDeps): Promise<{
    tx: {
        chainId: import("../onehive/schemas.js").ChainId;
        from: `0x${string}`;
        to: `0x${string}`;
        data: `0x${string}`;
        value: string;
    };
    submitted: false;
    collectRaw: string;
    account: `0x${string}`;
    action: "reopen-staking" | "collect" | "apply-waiting";
    block: string;
    blockHash: `0x${string}`;
} | {
    tx: {
        chainId: import("../onehive/schemas.js").ChainId;
        from: `0x${string}`;
        to: `0x${string}`;
        data: `0x${string}`;
        value: string;
    };
    submitted: false;
    iterations: string;
    account: `0x${string}`;
    action: "reopen-staking" | "collect" | "apply-waiting";
    block: string;
    blockHash: `0x${string}`;
} | {
    tx: {
        chainId: import("../onehive/schemas.js").ChainId;
        from: `0x${string}`;
        to: `0x${string}`;
        data: `0x${string}`;
        value: string;
    };
    submitted: false;
    phase: {
        from: "2";
        to: "0";
    };
    disputesWithoutJurors: "0";
    intent: {
        kind: "court.passPhase";
        phase: "2";
    };
    account: `0x${string}`;
    action: "reopen-staking" | "collect" | "apply-waiting";
    block: string;
    blockHash: `0x${string}`;
}>;
export {};
