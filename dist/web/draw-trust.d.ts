import { type Address, type Hex } from 'viem';
import type { Deployment } from '../deployments.js';
import type { CheckReader } from '../check-transaction.js';
export type DrawRngReader = Pick<CheckReader, 'getCode' | 'keeperSortition' | 'sortitionRng' | 'rngConsumer'>;
export type VerifiedDrawRng = {
    readonly address: Address;
    readonly codeHash: Hex;
};
/** Verify the jury-draw randomness source of a public test-dao deployment against the SHARED
 * reviewed pin, re-proving the full link chain and runtime code on-chain at BOTH the reviewed
 * source checkpoint and the observed block. Returns the pinned source on success, undefined on
 * any mismatch, missing reader capability, stale observation or read failure. Read-only: performs
 * no writes and must never be used to loosen the signing path. */
export declare function verifiedTestDaoDrawRng(deployment: Deployment, reader: DrawRngReader, observedBlock: bigint): Promise<VerifiedDrawRng | undefined>;
