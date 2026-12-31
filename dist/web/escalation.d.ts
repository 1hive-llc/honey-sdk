import { type Address } from 'viem';
import { type Kind, type Profile } from './profile.js';
import type { StakeDeps } from './stake.js';
export type EscalationQuote = {
    kind: Kind;
    id: string;
    account: Address;
};
export type EscalationPreview = EscalationQuote & {
    blockHash?: string | undefined;
};
export declare function queryEscalation(p: Profile, input: EscalationQuote | EscalationPreview, rpc: StakeDeps, preview?: boolean): Promise<{
    kind: Kind;
    id: string;
    account: `0x${string}`;
    blockHash: `0x${string}`;
    actionId: string;
    challengeId: string;
    block: string;
    approvalReady: boolean;
    deadline: string;
    challengerFeeEscrowRaw: string;
    submitterFeeRaw: string;
    balanceRaw: string;
    allowanceRaw: string;
    eligible: boolean;
} | {
    tx: {
        chainId: import("../onehive/schemas.js").ChainId;
        from: `0x${string}`;
        to: `0x${string}`;
        data: `0x${string}`;
        value: string;
    };
    submitted: false;
    kind: Kind;
    id: string;
    account: `0x${string}`;
    blockHash: `0x${string}`;
    actionId: string;
    challengeId: string;
    block: string;
    approvalReady: boolean;
    deadline: string;
    challengerFeeEscrowRaw: string;
    submitterFeeRaw: string;
    balanceRaw: string;
    allowanceRaw: string;
    eligible: boolean;
}>;
