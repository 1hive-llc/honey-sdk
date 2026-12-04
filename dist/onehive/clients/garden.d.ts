import type { ChainId, HexAddress } from '../schemas.js';
export type GardenListParams = {
    network: ChainId;
    first?: number;
    skip?: number;
    orderBy?: 'honeyLiquidity' | 'createdAt' | 'name';
};
export type GardenProposalsParams = {
    dao: string;
    network: ChainId;
    first?: number;
    skip?: number;
    statuses?: string[];
    types?: string[];
    orderBy?: 'createdAt' | 'updatedAt' | 'staked';
    orderDirection?: 'asc' | 'desc';
};
export type GardenUserParams = {
    address: HexAddress;
    network: ChainId;
};
export type GardenSummary = {
    id: string;
    name?: string;
    chainId: number;
    dao?: string;
    token?: {
        id?: string;
        symbol?: string;
        name?: string;
        decimals?: number;
    };
    proposalCount?: number;
    supporterCount?: number;
    honeyLiquidity?: string;
    active?: boolean;
};
export type GardenProposalSummary = {
    id: string;
    number?: string;
    title?: string;
    creator?: string;
    beneficiary?: string;
    requestedAmount?: string;
    status?: string;
    type?: string;
    metadataUri?: string;
    link?: string;
    createdAt?: string;
    updatedAt?: string;
    totalTokensStaked?: string;
    stable?: boolean;
};
export type GardenUserSummary = {
    id: string;
    address?: HexAddress;
    gardensSigned?: string[];
    supports: Array<{
        id?: string;
        organization?: string;
        representative?: string;
    }>;
};
export type GardenConvictionConfig = {
    id: string;
    decay: string;
    weight?: string;
    maxRatio?: string;
    pctBase: string;
    totalStaked?: string;
    minThresholdStakePercentage?: string;
};
type GraphqlRequest = <T = unknown>(url: string, query: string, variables?: Record<string, unknown>) => Promise<T>;
export type GardenConnectorDeps = {
    includeIndexMeta?: boolean;
    graphqlRequest?: GraphqlRequest;
    subgraphUrl?: string;
};
export type GardenReadResult<T> = {
    indexBlock?: string;
    indexingErrors?: boolean;
    data: T;
    warnings: string[];
};
export declare function normalizePage(first: number | undefined, skip: number | undefined, warnings: string[]): {
    first: number;
    skip: number;
};
export declare function summarizeGarden(raw: unknown, network: ChainId): GardenSummary;
export declare function summarizeProposal(raw: unknown): GardenProposalSummary;
export declare function summarizeUser(raw: unknown): GardenUserSummary;
export declare function listGardens(params: GardenListParams, deps?: GardenConnectorDeps): Promise<GardenReadResult<GardenSummary[]>>;
export declare function listGardenProposals(params: GardenProposalsParams, deps?: GardenConnectorDeps): Promise<GardenReadResult<GardenProposalSummary[]>>;
export declare function lookupGardenUser(params: GardenUserParams, deps?: GardenConnectorDeps): Promise<GardenReadResult<GardenUserSummary | null>>;
export declare function readGardenConvictionConfig(params: {
    dao: string;
    network: ChainId;
}, deps?: GardenConnectorDeps): Promise<GardenReadResult<GardenConvictionConfig>>;
export {};
