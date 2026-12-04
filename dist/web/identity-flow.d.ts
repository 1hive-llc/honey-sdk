import { type Address, type Hex } from 'viem';
import { type Profile } from './profile.js';
import type { StakeDeps } from './stake.js';
export type IdentityAction = 'approve' | 'deposit' | 'fund-fee' | 'apply' | 'finalize' | 'challenge-application' | 'defend-application' | 'challenge-member' | 'defend-member' | 'resolve-application' | 'resolve-member' | 'default-application' | 'default-member';
export type IdentityFlow = {
    account: Address;
    action?: IdentityAction;
    blockHash?: string | undefined;
    id?: string;
    member?: Address;
    evidenceHash?: Hex;
    amount?: string;
    fundingAmount?: string | undefined;
};
export declare function identityFlow(p: Profile, input: IdentityFlow, rpc: StakeDeps): Promise<{
    account: `0x${string}`;
    registry: `0x${string}`;
    ledger: `0x${string}`;
    member: `0x${string}`;
    verified: any;
    token: {
        symbol: string;
        decimals: number;
    };
    application: {
        id: string;
        status: number;
        challengeDeadline: string;
        responseDeadline: string;
        challenger: any;
        defender: any;
        rulingReady: any;
    } | null;
    memberChallenge: {
        id: string;
        responseDeadline: string;
        status: number;
        challenger: any;
        defender: any;
        rulingReady: any;
        disputeId: string | null;
    } | null;
    arbitrator: `0x${string}`;
    feeCost: string;
    feeBalance: string;
    blockHash: `0x${string}`;
    block: string;
    timestamp: string;
    applicationBond: string;
    challengeBond: string;
    responseBond: string;
    challengeDuration: string;
    responseDuration: string;
    available: string;
    balance: string;
    allowance: string;
} | {
    tx: {
        chainId: import("../onehive/schemas.js").ChainId;
        from: `0x${string}`;
        to: `0x${string}`;
        data: `0x${string}`;
        value: string;
    };
    submitted: boolean;
    account: `0x${string}`;
    registry: `0x${string}`;
    ledger: `0x${string}`;
    member: `0x${string}`;
    verified: any;
    token: {
        symbol: string;
        decimals: number;
    };
    application: {
        id: string;
        status: number;
        challengeDeadline: string;
        responseDeadline: string;
        challenger: any;
        defender: any;
        rulingReady: any;
    } | null;
    memberChallenge: {
        id: string;
        responseDeadline: string;
        status: number;
        challenger: any;
        defender: any;
        rulingReady: any;
        disputeId: string | null;
    } | null;
    arbitrator: `0x${string}`;
    feeCost: string;
    feeBalance: string;
    blockHash: `0x${string}`;
    block: string;
    timestamp: string;
    applicationBond: string;
    challengeBond: string;
    responseBond: string;
    challengeDuration: string;
    responseDuration: string;
    available: string;
    balance: string;
    allowance: string;
}>;
