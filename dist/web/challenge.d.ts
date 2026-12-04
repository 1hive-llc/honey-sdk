import { type Address } from 'viem';
import { type Kind, type Profile } from './profile.js';
import { type StakeDeps } from './stake.js';
export declare const challengePermissionAbi: readonly [{
    readonly name: "canPerformChallenge";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "actionId";
    }, {
        readonly type: "address";
        readonly name: "challenger";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}];
export type ChallengeQuote = {
    kind: Kind;
    id: string;
    account: Address;
};
export type ChallengePreview = ChallengeQuote & {
    blockHash?: string | undefined;
    offerHny: string;
    context: string;
};
export declare function queryChallenge(p: Profile, input: ChallengeQuote | ChallengePreview, rpc: StakeDeps): Promise<{
    token: {
        symbol: string;
        decimals: number;
    } | null;
    kind: Kind;
    id: string;
    account: `0x${string}`;
    block: string;
    blockHash: `0x${string}`;
    agreement: `0x${string}`;
    adapter: `0x${string}`;
    core: `0x${string}`;
    actionId: string;
    maximumOfferRaw: string;
    challengerCollateralRaw: string;
    arbitratorFeeRaw: string;
    totalDebitRaw: string;
    allowanceRaw: string;
    balanceRaw: string;
    eligible: boolean;
    approvalReady: boolean;
} | {
    settlementOfferRaw: string;
    tx: {
        chainId: import("../onehive/schemas.js").ChainId;
        from: `0x${string}`;
        to: `0x${string}`;
        data: `0x${string}`;
        value: string;
    };
    submitted: false;
    token: {
        symbol: string;
        decimals: number;
    } | null;
    kind: Kind;
    id: string;
    account: `0x${string}`;
    block: string;
    blockHash: `0x${string}`;
    agreement: `0x${string}`;
    adapter: `0x${string}`;
    core: `0x${string}`;
    actionId: string;
    maximumOfferRaw: string;
    challengerCollateralRaw: string;
    arbitratorFeeRaw: string;
    totalDebitRaw: string;
    allowanceRaw: string;
    balanceRaw: string;
    eligible: boolean;
    approvalReady: boolean;
}>;
