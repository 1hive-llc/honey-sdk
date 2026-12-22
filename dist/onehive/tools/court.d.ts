import { type ChainClient } from '../clients/chain.js';
import { type ChainId, type HexAddress, type OneHiveToolResult, type TxPreview } from '../schemas.js';
export type CourtStatusInput = {
    chainId?: ChainId;
    verifyCode?: boolean;
};
export type CourtHeartbeatTxInput = {
    maxTransitions?: number;
    from?: HexAddress;
    chainId?: ChainId;
};
export type CourtSubgraphStatusInput = {
    chainId?: ChainId;
    celesteSubgraphUrl?: string;
    agreementSubgraphUrl?: string;
    maxIndexedAgeSeconds?: number;
};
export type CourtStakeTxInput = {
    amountHny: string;
    juror?: HexAddress;
    data?: string;
    from?: HexAddress;
    chainId?: ChainId;
};
export type CourtTokenActivationTxInput = {
    amountHny: string;
    from?: HexAddress;
    chainId?: ChainId;
};
export type CourtCommitTxInput = {
    voteId?: string | number;
    disputeId?: string | number;
    roundId?: string | number;
    commitment?: `0x${string}`;
    outcome?: string | number;
    salt?: `0x${string}`;
    from?: HexAddress;
    chainId?: ChainId;
};
export type CourtRevealTxInput = {
    voteId?: string | number;
    disputeId?: string | number;
    roundId?: string | number;
    juror?: HexAddress;
    outcome: string | number;
    salt?: `0x${string}`;
    from?: HexAddress;
    chainId?: ChainId;
};
export type CourtAppealTxInput = {
    disputeId: string | number;
    roundId?: string | number;
    outcome?: string | number;
    ruling?: string | number;
    confirm?: boolean;
    mode?: 'create' | 'confirm';
    from?: HexAddress;
    chainId?: ChainId;
};
export type CourtRewardsInput = {
    disputeId: string | number;
    roundId?: string | number;
    juror?: HexAddress;
    from?: HexAddress;
    chainId?: ChainId;
};
export type CourtRewardsOutput = {
    disputeId: string;
    juror: HexAddress;
    rounds: Array<{
        roundId: string;
        weight: string;
        rewarded: boolean;
        claimable: boolean;
    }>;
    claimableRounds: string[];
};
export type CourtStatusOutput = {
    chainId: ChainId;
    court: HexAddress;
    currentTermId: string;
    termDuration: string;
    neededTermTransitions: string;
    needsHeartbeat: boolean;
    hasCode?: boolean;
};
export type SubgraphEndpointStatus = {
    name: 'celeste' | 'agreement';
    urlConfigured: boolean;
    ok: boolean;
    source?: 'cli' | 'env-url' | 'graph-gateway-id' | 'missing';
    redactedUrl?: string;
    error?: string;
    indexedCurrentTerm?: string;
    rpcCurrentTerm?: string;
    termLag?: string;
    latestIndexedTimestamp?: string;
    latestIndexedAgeSeconds?: string;
    stale?: boolean;
    sampleId?: string;
    fieldsAvailable?: string[];
    missingFields?: string[];
};
export type CourtSubgraphStatusOutput = {
    chainId: ChainId;
    rpcCurrentTermId?: string;
    endpoints: SubgraphEndpointStatus[];
};
type GraphRequestFn = <T>(url: string, query: string) => Promise<T>;
export type CourtDeps = {
    client?: ChainClient;
    graphRequest?: GraphRequestFn;
    now?: Date;
    addresses?: {
        court?: HexAddress;
        registry?: HexAddress;
        honey?: HexAddress;
    };
};
export declare function readCourtStatus(input?: CourtStatusInput, deps?: CourtDeps): Promise<OneHiveToolResult<CourtStatusOutput>>;
export declare function buildCourtHeartbeatPreview(input?: CourtHeartbeatTxInput, deps?: CourtDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function buildCourtStakePreview(input: CourtStakeTxInput, deps?: CourtDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function buildCourtTokenActivationPreview(input: CourtTokenActivationTxInput, action: 'activate' | 'deactivate' | 'unstake', deps?: CourtDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function buildCourtCommitPreview(input: CourtCommitTxInput, deps?: CourtDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function buildCourtRevealPreview(input: CourtRevealTxInput, deps?: CourtDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function buildCourtAppealPreview(input: CourtAppealTxInput, deps?: CourtDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function readCourtRewards(input: CourtRewardsInput, deps?: CourtDeps): Promise<OneHiveToolResult<CourtRewardsOutput>>;
export declare function buildCourtClaimRewardsPreview(input: CourtRewardsInput, deps?: CourtDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function readCourtSubgraphStatus(input?: CourtSubgraphStatusInput, deps?: CourtDeps): Promise<OneHiveToolResult<CourtSubgraphStatusOutput>>;
export {};
