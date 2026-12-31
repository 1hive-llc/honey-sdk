import { type Address } from 'viem';
type Client = {
    readContract<T = unknown>(request: {
        address: Address;
        abi: readonly unknown[];
        functionName: string;
        args?: unknown[];
        blockNumber?: bigint;
    }): Promise<T>;
};
/** Read only the identity bond context, excluding unrelated stake locks. */
export declare function readIdentityBond(client: Client, registry: Address, account: Address, token: Address, blockNumber: bigint): Promise<{
    account: `0x${string}`;
    token: `0x${string}`;
    lockedRaw: string;
    totalLockedRaw: string;
    block: string;
}>;
/** Read eligibility and the account's recorded vote at one block. */
export declare function readDecisionAccount(client: Client, voting: Address, voteId: string, account: Address, blockNumber: bigint): Promise<{
    account: `0x${string}`;
    voteId: string;
    canVote: boolean;
    state: "Absent" | "Yea" | "Nay";
    caster: `0x${string}`;
    block: string;
}>;
type ChallengeLog = {
    actionId: bigint;
    challengeId: bigint;
    blockNumber: bigint;
    logIndex: number;
};
/** Scan a bounded window and reconcile challenge records at the selected block. */
export declare function readOwnChallenges(client: Client, agreement: Address, account: Address, blockNumber: bigint, scan: (from: bigint, to: bigint) => Promise<readonly ChallengeLog[]>, options?: {
    maxSpan?: bigint;
    pageSize?: bigint;
}): Promise<{
    account: `0x${string}`;
    block: string;
    fromBlock: string;
    complete: boolean;
    rows: {
        collateralToken?: `0x${string}`;
        collateralRaw?: string;
        actionId: string;
        challengeId: string;
        app: `0x${string}`;
        appId: string;
        submitter: `0x${string}`;
        state: string | undefined;
        active: boolean;
        disputeId: string | null;
    }[];
}>;
/** Read Agreement-managed lock and withdrawable pool balance without double-counting other managers. */
export declare function readAgreementDeposits(client: Client, agreement: Address, account: Address, token: Address, blockNumber: bigint): Promise<{
    account: `0x${string}`;
    token: `0x${string}`;
    staking: `0x${string}`;
    lockedRaw: string;
    claimableRaw: string;
    block: string;
}>;
/** Attribute an open Agreement action's collateral to its submitter, bound to the caller's app record. */
export declare function readActionDeposit(client: Client, agreement: Address, app: Address, appId: string, actionId: string, account: Address, token: Address, blockNumber: bigint): Promise<{
    actionId: string;
    appId: string;
    lockedRaw: string;
    block: string;
}>;
/** Scan one bounded page of proposal IDs at one block, returning only the account's submissions. */
export declare function readAccountProposalPage(client: Client, voting: Address, account: Address, blockNumber: bigint, page: number, pageSize?: number): Promise<{
    rows: {
        kind: "proposals";
        id: string;
        title: string;
        state: string;
    }[];
    hasNext: boolean;
    block: string;
    unreadable: number;
}>;
export {};
