import { type Address, type Hex } from 'viem';
import { type Profile } from './profile.js';
import type { StakeDeps } from './stake.js';
export type CaseAction = 'open-appeal' | 'close-appeal' | 'settle-rewards' | 'deliver-ruling' | 'resolve';
export type CaseActionQuote = {
    id: string;
    account: Address;
    atBlockHash?: Hex;
};
export type CaseActionPreview = CaseActionQuote & {
    action: CaseAction;
    blockHash?: string | undefined;
};
/** Local-only, block-pinned case actions. Contract targets and dispute IDs come from the bound proposal. */
export declare function queryCaseActions(p: Profile, input: CaseActionQuote | CaseActionPreview, rpc: StakeDeps): Promise<{
    id: string;
    actionId: string;
    account: `0x${string}`;
    block: string;
    blockHash: `0x${string}`;
    coreId: string;
    localId: string;
    period: number;
    actions: CaseAction[];
} | {
    action: CaseAction;
    tx: {
        chainId: import("../onehive/schemas.js").ChainId;
        from: `0x${string}`;
        to: `0x${string}`;
        data: `0x${string}`;
        value: string;
    };
    submitted: false;
    id: string;
    actionId: string;
    account: `0x${string}`;
    block: string;
    blockHash: `0x${string}`;
    coreId: string;
    localId: string;
    period: number;
    actions: CaseAction[];
}>;
