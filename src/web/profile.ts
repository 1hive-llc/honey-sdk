import { isAddress, zeroAddress, type Address } from 'viem';
import type { ChainId, HexAddress } from '../onehive/schemas.js';

export class QueryFailure extends Error {
  constructor(readonly code: 'support-balance' | 'proposal-not-found' | 'decision-not-found' | 'decision-cannot-vote' | 'decision-cannot-enact' | 'execution-not-ready' | 'case-action-not-ready' | 'wrong-chain' | 'unavailable' | 'simulation' | 'jury-not-ready' | 'stake-not-configured' | 'stake-ineligible' | 'stake-hidden-votes' | 'stake-juror-cap' | 'stake-total-cap' | 'stake-paused' | 'stake-court-limit' | 'identity-not-ready' | 'stake-not-ready' | 'decision-not-ready' | 'challenge-not-ready' | 'challenge-stale' | 'evidence-not-ready' | 'escalation-not-ready' | 'escalation-stale' | 'appeal-not-ready') { super(code); }
}
export type Kind = 'proposals' | 'votes';
export type Area = Kind | 'cases';
export const validId = (id: string) => /^(0|[1-9]\d{0,77})$/.test(id) && BigInt(id) < 2n ** 256n;
export function validAddress(value: string): value is HexAddress {
  return isAddress(value) && value.toLowerCase() !== zeroAddress;
}

/** Explicit deployment configuration used by the shared domain readers. */
export type Profile = {
  chainId: ChainId;
  honey: Address;
  contracts: { agreement?: Address; conviction?: Address; decision?: Address };
  jurySimulation: boolean;
  verifiedTestDao: boolean;
  adapter?: Address | undefined;
  stake?: { core: Address; courtId: string } | undefined;
  appealKit?: Address | undefined;
  identityRegistry?: Address | undefined;
  evidenceFromBlock?: string | undefined;
  /** Trusted runtime pin of the jury-draw randomness source (never client input). Absent: draw steps stay unsupported. */
  drawRng?: Address | undefined;
};
