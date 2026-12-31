import { type Address, type Hex } from 'viem';
import { Snapshot } from '../kleros-court/snapshot.js';
import { type Profile } from './profile.js';
export type StakeRead = {
    account: Address;
};
export type StakePreview = StakeRead & {
    target: string;
    blockHash?: string | undefined;
};
export type StakeDeps = {
    chain: () => Promise<number>;
    block: () => Promise<{
        hash: Hex | null;
        number: bigint | null;
        timestamp: bigint;
    }>;
    blockByHash?: (hash: Hex) => Promise<{
        hash: Hex | null;
        number: bigint | null;
        timestamp: bigint;
    }>;
    call: (call: {
        from?: Address;
        to: Address;
        data: Hex;
    }, hash: Hex) => Promise<Hex>;
};
declare function view(s: Snapshot, adapter: Address, core: Address, court: bigint, account: Address, canPreview: boolean, honey: Address, includeToken: boolean): {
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
};
export declare function stakeTargetRaw(value: string): bigint;
export declare function withStakeSnapshot<T>(p: Profile, input: StakeRead & {
    blockHash?: string | undefined;
}, rpc: StakeDeps, evaluate: (current: ReturnType<typeof view>, s: Snapshot, core: Address, courtId: string, account: Address, hash: Hex) => Promise<T>, includeToken?: boolean): Promise<T>;
export declare function queryStake(p: Profile, input: StakeRead | StakePreview, rpc: StakeDeps): Promise<{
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
} | {
    targetStakeRaw: string;
    delivery: string;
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
export {};
