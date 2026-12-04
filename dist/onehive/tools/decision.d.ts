import { type ChainClient } from '../clients/chain.js';
import { type ChainId, type HexAddress, type HexData, type OneHiveToolResult, type TxPreview } from '../schemas.js';
export type DecisionDeps = {
    client?: ChainClient;
    decision?: HexAddress;
};
export type DecisionGetVoteInput = {
    voteId: string | number;
    voter?: HexAddress;
    chainId?: ChainId;
};
export type DecisionNewVoteInput = {
    context: string;
    executionScript?: HexData;
    from?: HexAddress;
    chainId?: ChainId;
};
export type DecisionVoteTxInput = {
    voteId: string | number;
    supports: boolean;
    principal?: HexAddress | undefined;
    from?: HexAddress;
    chainId?: ChainId;
};
export type DecisionExecuteTxInput = {
    voteId: string | number;
    executionScript: HexData;
    from?: HexAddress;
    chainId?: ChainId;
};
export type DecisionVoteState = {
    voteId: string;
    status: 'Normal' | 'Paused' | 'Cancelled' | 'Executed' | `Unknown(${number})`;
    statusCode: number;
    yea: string;
    nay: string;
    totalPower: string;
    startDate: string;
    snapshotBlock: string;
    settingId: string;
    actionId: string;
    pausedAt: string;
    pauseDuration: string;
    quietEndingExtensionDuration: string;
    quietEndingSnapshotSupport: 'Absent' | 'Yea' | 'Nay' | `Unknown(${number})`;
    executionScriptHash: HexData;
    setting: {
        voteTime: string;
        supportRequiredPct: string;
        minAcceptQuorumPct: string;
        delegatedVotingPeriod: string;
        quietEndingPeriod: string;
        quietEndingExtension: string;
        executionDelay: string;
    };
    canExecute: boolean;
    isOpenForVoting: boolean;
    voter?: {
        address: HexAddress;
        canVote: boolean;
        state: 'Absent' | 'Yea' | 'Nay' | `Unknown(${number})`;
        caster: HexAddress;
    };
};
export declare function decisionVotingAddress(address?: HexAddress): HexAddress;
export declare function readDecisionVote(input: DecisionGetVoteInput, deps?: DecisionDeps): Promise<OneHiveToolResult<DecisionVoteState>>;
export declare function listDecisionVotes(input: {
    chainId?: ChainId;
    limit?: number;
    skip?: number;
    newestFirst?: boolean;
}, deps?: DecisionDeps): Promise<OneHiveToolResult<{
    votes: DecisionVoteState[];
    total: string;
    hasNext: boolean;
}>>;
export declare function buildDecisionNewVotePreview(input: DecisionNewVoteInput, deps?: DecisionDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function buildDecisionCastVotePreview(input: DecisionVoteTxInput, deps?: DecisionDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function buildDecisionExecutePreview(input: DecisionExecuteTxInput, deps?: DecisionDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function decisionEnd(v: DecisionVoteState, timestamp: bigint): string;
