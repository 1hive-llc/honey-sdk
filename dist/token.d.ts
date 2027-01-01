import type { ChainClient } from './onehive/clients/chain.js';
import { erc20Abi } from './abis/erc20.js';
type Address = `0x${string}`;
type BalanceRequest = {
    address: Address;
    abi: typeof erc20Abi;
    functionName: 'balanceOf';
    args: readonly [Address];
    blockNumber: bigint;
};
/** Read a token balance from a caller-supplied client at a specific block. */
export declare function readTokenBalance(read: (request: BalanceRequest) => Promise<bigint>, token: Address, account: Address, blockNumber: bigint): Promise<bigint>;
export declare function readTokenMetadata(client: ChainClient, address: Address): Promise<{
    address: `0x${string}`;
    symbol: string;
    decimals: number;
} | null>;
export declare function readConvictionTokenMetadata(client: ChainClient, conviction: Address, getter: 'requestToken' | 'stableToken' | 'stakeToken'): Promise<{
    address: `0x${string}`;
    symbol: string;
    decimals: number;
} | null>;
export declare function readDecisionTokenMetadata(client: ChainClient, decision: Address, expected?: Address): Promise<{
    address: `0x${string}`;
    symbol: string;
    decimals: number;
} | null>;
export {};
