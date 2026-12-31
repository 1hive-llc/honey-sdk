import type { Address, Hex } from 'viem';
import type { Deployment } from '../deployments.js';
export type PublicCourtPin = {
    readonly label: 'test-dao';
    readonly chainId: 100;
    /** The manifest-pinned KeeperCore the deployment must name. */
    readonly keeperCore: Address;
    /** The exact manifest source checkpoint (number AND hash) the deployment must carry. */
    readonly checkpoint: {
        readonly blockNumber: bigint;
        readonly blockHash: Hex;
    };
    /** Observed KeeperCore.sortitionModule() at the checkpoint, re-proven on-chain on every check. */
    readonly sortitionModule: Address;
    /** Observed SortitionModule.rng() (BlockhashRNG), re-proven on-chain on every check. */
    readonly rng: Address;
    /** keccak256 of the deployed BlockhashRNG runtime code (never a SHA-256 file digest). */
    readonly rngCodeHash: Hex;
};
/** Resolve the reviewed public court pin for a deployment, or undefined.
 * Matches ONLY on the full fixed identity: label 'test-dao', chainId 100, the pinned KeeperCore and the
 * exact checkpoint blockNumber AND blockHash. No chainId-only authority, no caller-supplied pins, and the
 * returned object is frozen shared source — callers cannot alter it. */
export declare function reviewedPublicCourtPin(deployment: Deployment): PublicCourtPin | undefined;
