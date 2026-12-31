import type { HexAddress, HexData } from '../schemas.js';
export type ReceiptLog = {
    address: HexAddress;
    topics: readonly HexData[];
    data: HexData;
};
export type ProposalAddedReadback = {
    eventName: 'ProposalAdded';
    proposalId: string;
    actionId: string;
    entity: HexAddress;
    title: string;
    link: HexData;
    amount: string;
    stable: boolean;
    beneficiary: HexAddress;
};
export type StakeEventReadback = {
    eventName: 'StakeAdded' | 'StakeWithdrawn';
    proposalId: string;
    entity?: HexAddress;
    amount: string;
    tokensStaked: string;
    totalTokensStaked: string;
    conviction: string;
};
export type AgreementEventReadback = {
    eventName: string;
    actionId?: string;
    challengeId?: string;
    signer?: HexAddress;
    settingId?: string;
};
export type DecisionEventReadback = {
    eventName: string;
    voteId?: string;
    actionId?: string;
    creator?: HexAddress;
    voter?: HexAddress;
    caster?: HexAddress;
    supports?: boolean;
    context?: HexData;
    executionScript?: HexData;
};
export declare function findProposalAddedLog(logs: readonly ReceiptLog[], convictionVotingAddress?: HexAddress): ProposalAddedReadback;
export declare function findStakeEventLog(logs: readonly ReceiptLog[], eventName: 'StakeAdded' | 'StakeWithdrawn', convictionVotingAddress?: HexAddress): StakeEventReadback;
export declare function decodeDecisionEvents(logs: readonly ReceiptLog[], votingAddress?: HexAddress): DecisionEventReadback[];
export declare function decodeAgreementEvents(logs: readonly ReceiptLog[], agreementAddress?: HexAddress): AgreementEventReadback[];
