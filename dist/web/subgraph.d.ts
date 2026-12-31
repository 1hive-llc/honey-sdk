import type { Address } from 'viem';
type CanonicalCheck = (block: number, hash: string) => Promise<boolean>;
export type IndexedProposal = {
    title: string;
    link: string;
    submitter: Address;
    amount: bigint;
    stable: boolean;
    beneficiary: Address;
    actionId: bigint;
    createdAt: string;
};
/** A missing, malformed, stale or unhealthy index is never authoritative. */
export declare function indexedProposal(url: string, id: bigint, chainBlock: bigint, request?: typeof fetch, floor?: bigint, expected?: {
    convictionVoting: string;
    decisionVoting: string;
    agreement: string;
    honey: string;
}, check?: CanonicalCheck): Promise<IndexedProposal | null>;
export declare function indexStatus(url: string, head: bigint, request?: typeof fetch, now?: number, check?: CanonicalCheck): Promise<{
    lagSeconds: number | null;
    errors: boolean;
} | null>;
export declare function indexedSupport(url: string, account: Address, head: bigint, expected: {
    convictionVoting: string;
    decisionVoting: string;
    agreement: string;
    honey: string;
}, request?: typeof fetch, floor?: bigint, check?: CanonicalCheck): Promise<{
    totalStakeRaw: string;
    proposals: {
        proposalId: string;
        stakeRaw: string;
    }[];
} | null>;
export declare function indexedProposalPage(url: string, head: bigint, expected: {
    convictionVoting: string;
    decisionVoting: string;
    agreement: string;
    honey: string;
}, page: number, request?: typeof fetch, floor?: bigint, check?: CanonicalCheck): Promise<{
    rows: {
        kind: 'proposals';
        id: string;
        title: string;
        state: string;
        link: string;
    }[];
    indexBlock: string;
    hasNext: boolean;
} | null>;
export declare function indexedDecision(url: string, id: bigint, head: bigint, expected: {
    convictionVoting: string;
    decisionVoting: string;
    agreement: string;
    honey: string;
}, request?: typeof fetch, floor?: bigint, check?: CanonicalCheck): Promise<{
    creator: Address;
    context: `0x${string}`;
    executionScript: `0x${string}`;
    executedAt: bigint | null;
} | null>;
export declare function indexedSupportHistory(url: string, id: bigint, from: bigint, to: bigint, head: bigint, expected: {
    convictionVoting: string;
    decisionVoting: string;
    agreement: string;
    honey: string;
}, request?: typeof fetch, floor?: bigint, check?: CanonicalCheck): Promise<{
    account: Address;
    proposalId: bigint;
    amount: bigint;
    added: boolean;
    blockNumber: bigint;
    logIndex: number;
}[] | null>;
export declare function indexedCaseCandidates(url: string, head: bigint, expected: {
    convictionVoting: string;
    decisionVoting: string;
    agreement: string;
    honey: string;
}, page: number, request?: typeof fetch, floor?: bigint, check?: CanonicalCheck, options?: {
    includeResolved?: boolean;
}): Promise<{
    items: {
        kind: 'proposals';
        id: string;
        title: string;
        state: string;
    }[];
    indexBlock: string;
    hasNext: boolean;
    scanned: number;
    unknown: number;
    indexingErrors: false;
} | null>;
export declare function indexedAccountProposals(url: string, account: Address, head: bigint, expected: {
    convictionVoting: string;
    decisionVoting: string;
    agreement: string;
    honey: string;
}, page: number, request?: typeof fetch, floor?: bigint, check?: CanonicalCheck): Promise<{
    rows: {
        kind: 'proposals';
        id: string;
        title: string;
        state: string;
    }[];
    hasNext: boolean;
    unreadable: number;
} | null>;
export declare function indexedChallengeEvents(url: string, from: bigint, to: bigint, head: bigint, expected: {
    convictionVoting: string;
    decisionVoting: string;
    agreement: string;
    honey: string;
}, request?: typeof fetch, floor?: bigint, check?: CanonicalCheck): Promise<{
    actionId: bigint;
    challengeId: bigint;
    blockNumber: bigint;
    logIndex: number;
}[] | null>;
export {};
