import type { ChainId } from '../schemas.js';
export declare function validateRpcUrl(value: string, loopbackOnly?: boolean): URL;
export declare function rpcTransport(chainId: ChainId, rpcUrl: string): import("viem").HttpTransport<undefined, false>;
