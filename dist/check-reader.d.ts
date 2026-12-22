import { type Address, type Hex, type PublicClient } from 'viem';
import { type Deployment } from './deployments.js';
import type { CheckReader } from './check-transaction.js';
export declare class CollateralShortfall extends Error {
    readonly missing: bigint;
    readonly token: Address;
    constructor(missing: bigint, token: Address);
}
/** A single-RPC reader. Unsupported expected effects throw and cannot authorize signing. */
export declare function checkReader(client: PublicClient, deployment: Deployment, prior?: {
    account: Address;
    to: Address;
    data: Hex;
}[]): CheckReader;
