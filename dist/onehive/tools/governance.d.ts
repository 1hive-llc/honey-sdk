import { type ChainClient } from '../clients/chain.js';
import { type HexAddress, type OneHiveToolResult, type TxPreview } from '../schemas.js';
export type GovernanceGetProposalInput = {
    proposalId: string | number;
    chainId?: 100 | 10200 | 31337;
};
export type GovernanceAddProposalTxInput = {
    title: string;
    link: string;
    requestedAmountHnyOrWxDai: string;
    stableRequestAmount: boolean;
    beneficiary: HexAddress;
    from?: HexAddress;
    chainId?: 100 | 10200 | 31337;
};
export type GovernanceStakeTxInput = {
    proposalId: string | number;
    amountHny?: string;
    all?: boolean;
    from?: HexAddress;
    chainId?: 100 | 10200 | 31337;
};
export type GovernanceWithdrawTxInput = GovernanceStakeTxInput;
export type GovernanceProposalActionInput = {
    proposalId: string | number;
    from?: HexAddress;
    chainId?: 100 | 10200 | 31337;
};
export type { ConvictionProposalState } from '../../conviction.js';
import { type ConvictionProposalState } from '../../conviction.js';
export { ProposalNotFound } from '../../conviction.js';
export declare function convictionVotingAddress(address?: HexAddress): HexAddress;
export declare function readConvictionProposal(input: GovernanceGetProposalInput, client: ChainClient, conviction?: HexAddress): Promise<ConvictionProposalState>;
export type BuildGovernancePreviewDeps = {
    client?: ChainClient;
    conviction?: HexAddress;
};
export declare function buildAddProposalPreview(input: GovernanceAddProposalTxInput, deps?: BuildGovernancePreviewDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function buildProposalTokenPreview(input: GovernanceStakeTxInput, kind: 'stake' | 'withdraw', deps?: BuildGovernancePreviewDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function buildProposalActionPreview(input: GovernanceProposalActionInput, action: 'execute' | 'cancel', deps?: BuildGovernancePreviewDeps): Promise<OneHiveToolResult<TxPreview>>;
