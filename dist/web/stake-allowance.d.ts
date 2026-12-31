import { type Address } from 'viem';
import { type Profile } from './profile.js';
import { type StakeDeps } from './stake.js';
export type StakeAllowancePreview = {
    account: Address;
    blockHash?: string | undefined;
} & ({
    mode: 'increase';
    target: string;
} | {
    mode: 'clear';
    target?: string | undefined;
});
export declare function queryStakeAllowance(p: Profile, input: StakeAllowancePreview, rpc: StakeDeps): Promise<{
    mode: "clear" | "increase";
    spender: `0x${string}`;
    approvalRaw: string;
    tx: {
        chainId: import("../onehive/schemas.js").ChainId;
        from: `0x${string}`;
        to: `0x${string}`;
        data: `0x${string}`;
        value: string;
    };
    submitted: boolean;
    balanceRaw: string;
    allowanceRaw: string;
    eligible: boolean;
    canPreview: boolean;
    token?: {
        symbol: string;
        decimals: number;
    };
    queuedStakeRaw?: string[] | null;
    account: `0x${string}`;
    courtId: string;
    blockHash: string;
    block: string;
    currentStakeRaw: string;
    totalStakeRaw: string;
    totalLockedRaw: string;
    minimumStakeRaw: string;
    maxStakePerJurorRaw: string;
    maxTotalStakedRaw: string;
    totalStakedRaw: string;
}>;
