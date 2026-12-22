import type { ChainClient } from '../clients/chain.js';
import { type ChainId, type HexAddress } from '../schemas.js';
export type ContextResolveInput = {
    chainId?: ChainId;
    verifyCode?: boolean;
    includeBalancesFor?: HexAddress;
};
export type ContextResolveOutput = {
    chain: {
        id: ChainId;
        name: string;
        nativeCurrency: string;
        rpcUrl?: string;
    };
    contracts: Record<string, HexAddress>;
    tokens: Record<string, {
        address: HexAddress;
        decimals?: number;
        symbol?: string;
        balance?: string;
    }>;
    featureFlags: {
        disputableVotingWritesEnabled: boolean;
        mainnetSubmissionEnabled: boolean;
    };
    verification: Array<{
        name: string;
        address: HexAddress;
        hasCode?: boolean;
        bytecodeHash?: string;
    }>;
};
export declare class WrongChainError extends Error {
    readonly requestedChainId: ChainId;
    readonly actualChainId: number;
    constructor(requestedChainId: ChainId, actualChainId: number);
}
export declare function resolveOneHiveContext(input: ContextResolveInput, client: ChainClient, overrides?: {
    contracts?: Record<string, HexAddress>;
    tokens?: Partial<Record<'HNY' | 'WXDAI', HexAddress>>;
}): Promise<ContextResolveOutput & {
    warnings: string[];
}>;
