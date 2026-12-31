// Read-only verified randomness binding for the public test-dao court.
// Uses the shared fixed internal selector in public-court-pin.ts (no mutable export, no caller-supplied pins),
// imports CheckReader from check-transaction.ts, and narrows optional CheckReader methods at runtime.
// Any missing method, failed read, stale block or mismatch returns undefined (fail closed).
import { getAddress, keccak256, type Address, type Hex } from 'viem';
import type { Deployment } from '../deployments.js';
import type { CheckReader } from '../check-transaction.js';
import { reviewedPublicCourtPin } from './public-court-pin.js';

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export type DrawRngReader = Pick<CheckReader, 'getCode' | 'keeperSortition' | 'sortitionRng' | 'rngConsumer'>;
export type VerifiedDrawRng = { readonly address: Address; readonly codeHash: Hex };

/** Verify the jury-draw randomness source of a public test-dao deployment against the SHARED
 * reviewed pin, re-proving the full link chain and runtime code on-chain at BOTH the reviewed
 * source checkpoint and the observed block. Returns the pinned source on success, undefined on
 * any mismatch, missing reader capability, stale observation or read failure. Read-only: performs
 * no writes and must never be used to loosen the signing path. */
export async function verifiedTestDaoDrawRng(
  deployment: Deployment,
  reader: DrawRngReader,
  observedBlock: bigint
): Promise<VerifiedDrawRng | undefined> {
  const pin = reviewedPublicCourtPin(deployment);
  if (!pin) return undefined;
  const { sortitionRng, rngConsumer } = reader;
  if (typeof sortitionRng !== 'function' || typeof rngConsumer !== 'function') return undefined;
  if (typeof observedBlock !== 'bigint' || observedBlock < pin.checkpoint.blockNumber) return undefined;
  const rngAddress = getAddress(pin.rng);
  try {
    for (const block of [...new Set([pin.checkpoint.blockNumber, observedBlock])]) {
      const module = await reader.keeperSortition(block);
      if (!same(module, pin.sortitionModule)) return undefined;
      const rng = await sortitionRng(module, block);
      if (!same(rng, pin.rng)) return undefined;
      const code = await reader.getCode(rngAddress, block);
      if (!code || code === '0x' || !same(keccak256(code), pin.rngCodeHash)) return undefined;
      const consumer = await rngConsumer(rngAddress, block);
      if (!same(consumer, module)) return undefined;
    }
  } catch {
    return undefined;
  }
  return Object.freeze({ address: rngAddress, codeHash: pin.rngCodeHash });
}
