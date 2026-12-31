// Fixed reviewed deployment pin for the verified public test-dao court (chain 100).
// Review-owned source (like REVIEWED_FORK_SOURCES in deployments.ts): never read from env, config,
// a manifest field, an agent key or a request, and no mutable export — only the frozen selector below.
// Both the read-only randomness binding (draw-trust.ts) and the signing check (check-transaction.ts)
// resolve the pin through this single selector.
import type { Address, Hex } from 'viem';
import type { Deployment } from '../deployments.js';

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export type PublicCourtPin = {
  readonly label: 'test-dao';
  readonly chainId: 100;
  /** The manifest-pinned KeeperCore the deployment must name. */
  readonly keeperCore: Address;
  /** The exact manifest source checkpoint (number AND hash) the deployment must carry. */
  readonly checkpoint: { readonly blockNumber: bigint; readonly blockHash: Hex };
  /** Observed KeeperCore.sortitionModule() at the checkpoint, re-proven on-chain on every check. */
  readonly sortitionModule: Address;
  /** Observed SortitionModule.rng() (BlockhashRNG), re-proven on-chain on every check. */
  readonly rng: Address;
  /** keccak256 of the deployed BlockhashRNG runtime code (never a SHA-256 file digest). */
  readonly rngCodeHash: Hex;
};

// Single reviewed entry: chain-100 verified test-dao at manifest source block 49814595
// (KeeperCore -> SortitionModule -> BlockhashRNG), independently verified against the finalized
// chain at block 49976741 including every link and matching runtime code bytes.
const REVIEWED_PUBLIC_COURT_PINS: readonly PublicCourtPin[] = Object.freeze([Object.freeze({
  label: 'test-dao' as const,
  chainId: 100 as const,
  keeperCore: '0x070f9b6e36d03c670873d673f05cc4cde39cd97d' as Address,
  checkpoint: Object.freeze({
    blockNumber: 49814595n,
    blockHash: '0x3d9b3faeeca04c5b8b0c8f140a439588b14d3ac8e6fbe596bc07fa37f5f4a0bd' as Hex
  }),
  sortitionModule: '0x3dce610a102fc385237d953f0624aee8a00b4ea2' as Address,
  rng: '0xde6368512b66956144742461ecfa10639b12f443' as Address,
  rngCodeHash: '0xcf54f7a2a51ee9f70c2d3f139625c701ae6fe40580e67464ff016963e252623a' as Hex
})]);

/** Resolve the reviewed public court pin for a deployment, or undefined.
 * Matches ONLY on the full fixed identity: label 'test-dao', chainId 100, the pinned KeeperCore and the
 * exact checkpoint blockNumber AND blockHash. No chainId-only authority, no caller-supplied pins, and the
 * returned object is frozen shared source — callers cannot alter it. */
export function reviewedPublicCourtPin(deployment: Deployment): PublicCourtPin | undefined {
  const checkpoint = deployment.checkpoint;
  const core = deployment.contracts.KeeperCore?.address;
  if (
    deployment.label !== 'test-dao' ||
    deployment.chainId !== 100 ||
    !checkpoint ||
    typeof checkpoint.blockNumber !== 'bigint' ||
    typeof checkpoint.blockHash !== 'string' ||
    typeof core !== 'string'
  ) return undefined;
  return REVIEWED_PUBLIC_COURT_PINS.find(pin =>
    pin.label === deployment.label &&
    pin.chainId === deployment.chainId &&
    same(pin.keeperCore, core) &&
    pin.checkpoint.blockNumber === checkpoint.blockNumber &&
    same(pin.checkpoint.blockHash, checkpoint.blockHash)
  );
}
