import { type Transport } from 'viem';
import type { ChainId, HexAddress, HexData, TxPreview } from '../schemas.js';
export type ContractReadRequest = {
    address: HexAddress;
    abi: readonly unknown[];
    functionName: string;
    args?: unknown[];
    blockNumber?: bigint;
};
export type ContractSimulationRequest = ContractReadRequest & {
    account?: HexAddress;
    value?: bigint;
};
export type ChainClient = {
    chainId: ChainId;
    rpcUrl?: string;
    getChainId(): Promise<number>;
    getBytecode(address: HexAddress): Promise<HexData | undefined>;
    readContract<T = unknown>(request: ContractReadRequest): Promise<T>;
    getBlockNumber?(): Promise<bigint>;
    simulateContract(request: ContractSimulationRequest): Promise<{
        status: 'success' | 'revert';
        gasEstimate?: bigint;
        revertReason?: string;
    }>;
    call?(tx: Pick<TxPreview, 'to' | 'data' | 'value' | 'from'>): Promise<HexData>;
    estimateGas(tx: Pick<TxPreview, 'to' | 'data' | 'value' | 'from'>): Promise<bigint>;
};
export type CreateViemChainClientOptions = {
    chainId: ChainId;
} & ({
    rpcUrl: string;
    transport?: Transport;
} | {
    rpcUrl?: string;
    transport: Transport;
});
export declare function createViemChainClient(options: CreateViemChainClientOptions): ChainClient;
export declare function requireChainClient(client: ChainClient | undefined): ChainClient;
export declare function hasCode(client: Pick<ChainClient, 'getBytecode'>, address: HexAddress): Promise<boolean>;
