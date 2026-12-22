import { listGardenProposals, readGardenConvictionConfig, type GardenConnectorDeps, type GardenProposalSummary } from '../clients/garden.js';
import { type ChainClient } from '../clients/chain.js';
import { type ChainId, type HexAddress, type OneHiveToolResult } from '../schemas.js';
import { type ConvictionProposalState } from './governance.js';
export type HoneyProposalsListInput = {
    chainId?: ChainId;
    network?: ChainId;
    dao?: string;
    first?: number;
    limit?: number;
    skip?: number;
    statuses?: string[];
    types?: string[];
    orderBy?: 'createdAt' | 'updatedAt' | 'staked';
    orderDirection?: 'asc' | 'desc';
    crossCheckRpc?: boolean;
};
export type HoneyProposalForecastInput = {
    proposalId: string | number;
    chainId?: ChainId;
    network?: ChainId;
    dao?: string;
    averageBlockTimeSeconds?: number;
};
export type HoneyProposalCrossCheck = {
    checked: boolean;
    ok: boolean;
    proposalId?: string;
    rpc?: ConvictionProposalState;
    mismatches: Array<{
        field: string;
        subgraph?: string;
        rpc?: string;
    }>;
    error?: string;
    skippedReason?: string;
};
export type HoneyProposalSummary = GardenProposalSummary & {
    honeyContext: 'canonical-1hive';
    rpcCrossCheck?: HoneyProposalCrossCheck;
};
export type HoneyProposalsListOutput = {
    source: 'gardens-subgraph' | 'gardens-subgraph+rpc-cross-check';
    dao: string;
    chainId: ChainId;
    proposals: HoneyProposalSummary[];
    crossCheckSummary: {
        checked: number;
        passed: number;
        failed: number;
        errors: number;
    };
};
export type { HoneyProposalForecastOutput } from '../../forecast.js';
import { type HoneyProposalForecastOutput } from '../../forecast.js';
export type HoneyProposalDeps = {
    client?: ChainClient;
    garden?: GardenConnectorDeps;
    conviction?: HexAddress;
    listGardenProposals?: typeof listGardenProposals;
    readGardenConvictionConfig?: typeof readGardenConvictionConfig;
};
export declare function forecastHoneyProposal(input: HoneyProposalForecastInput, deps?: HoneyProposalDeps): Promise<OneHiveToolResult<HoneyProposalForecastOutput>>;
export declare function listHoneyProposals(input: HoneyProposalsListInput, deps?: HoneyProposalDeps): Promise<OneHiveToolResult<HoneyProposalsListOutput>>;
