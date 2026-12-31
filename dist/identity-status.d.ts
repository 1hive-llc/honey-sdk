import type { ChainClient } from './onehive/clients/chain.js';
import type { HexAddress } from './onehive/schemas.js';
export declare function identityStatus(client: ChainClient, registry: HexAddress, account: HexAddress, block: bigint, timestamp: bigint): Promise<{
    account: `0x${string}`;
    applicationId: string;
    applicationStatus: string;
    challengeDeadline: null;
    verified: boolean;
    identityStatus: number;
} | {
    applicationStatus: string;
    challengeDeadline: string;
    verified: boolean;
    identityStatus: number;
    disputeId?: string;
    responseDeadline?: string;
    account: `0x${string}`;
    applicationId: string;
}>;
