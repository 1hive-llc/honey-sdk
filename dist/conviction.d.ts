type HexAddress = `0x${string}`;
type GovernanceGetProposalInput = {
    proposalId: string | number;
    chainId?: 100 | 10200 | 31337;
};
type ReadClient = {
    getChainId(): Promise<number>;
    readContract<T = unknown>(request: {
        address: HexAddress;
        abi: readonly unknown[];
        functionName: string;
        args?: unknown[];
        blockNumber?: bigint;
    }): Promise<T>;
};
export type ConvictionProposalState = {
    proposalId: string;
    reservedAbstain: boolean;
    open: boolean;
    executed: boolean;
    status: 'Active' | 'Paused' | 'Cancelled' | 'Executed' | `Unknown(${number})`;
    statusCode: number;
    requestedAmount: string;
    stableRequestAmount: boolean;
    beneficiary: HexAddress;
    stakedTokens: string;
    convictionLast: string;
    blockLast: string;
    agreementActionId: string;
    submitter: HexAddress;
    threshold: string;
};
export declare class ProposalNotFound extends Error {
    constructor(id: string);
}
export declare function readConvictionProposal(input: GovernanceGetProposalInput, client: ReadClient, address: HexAddress): Promise<ConvictionProposalState>;
/** Read governance parameters and pool balance at one caller-selected block. */
export declare function readConvictionParameters(client: ReadClient, address: HexAddress, blockNumber: bigint): Promise<{
    vault: `0x${string}`;
    requestToken: `0x${string}`;
    stakeToken: `0x${string}`;
    poolBalanceRaw: string;
    effectiveSupplyRaw: string;
    totalStakedRaw: string;
    minimumStakeRaw: string;
    decay: string;
    weight: string;
    maxRatio: string;
    base: string;
}>;
/** Read an account's proposal allocation at the specified block. */
export declare function readProposalVoterStake(client: ReadClient, address: HexAddress, proposalId: string | number, account: HexAddress, blockNumber: bigint): Promise<bigint>;
export type StakeHistoryLog = {
    account: HexAddress;
    proposalId: bigint;
    amount: bigint;
    added: boolean;
    blockNumber: bigint;
    logIndex: number;
};
/** Reconstruct an allocation from bounded, complete events and reconcile it with the pinned getter. */
export declare function readStakeHistory(client: ReadClient, address: HexAddress, proposalId: string | number, account: HexAddress, blockNumber: bigint, scan: (from: bigint, to: bigint) => Promise<readonly StakeHistoryLog[]>, options?: {
    maxSpan?: bigint;
    pageSize?: bigint;
}): Promise<{
    blockNumber: string;
    logIndex: string;
    amountRaw: string;
    added: boolean;
    stakeAfterRaw: string;
}[] | null>;
/** Read and reconcile the complete account allocation at the caller's block. */
export declare function readAccountSupport(client: ReadClient, address: HexAddress, account: HexAddress, blockNumber: bigint): Promise<{
    totalStakeRaw: string;
    proposals: {
        proposalId: string;
        stakeRaw: string;
    }[];
}>;
export declare function reconciledCandidateCount(allocations: readonly bigint[], total: bigint): number | null;
export declare function reconciledSupporterCount(events: readonly StakeHistoryLog[], proposalId: bigint, total: bigint): number | null;
export {};
