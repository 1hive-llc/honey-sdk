import { type Address } from 'viem';
import type { ChainId, HexAddress } from '../onehive/schemas.js';
export declare class QueryFailure extends Error {
    readonly code: 'support-balance' | 'proposal-not-found' | 'decision-not-found' | 'decision-cannot-vote' | 'decision-cannot-enact' | 'execution-not-ready' | 'case-action-not-ready' | 'wrong-chain' | 'unavailable' | 'simulation' | 'jury-not-ready' | 'stake-not-configured' | 'stake-ineligible' | 'stake-hidden-votes' | 'stake-juror-cap' | 'stake-total-cap' | 'stake-paused' | 'stake-court-limit' | 'identity-not-ready' | 'stake-not-ready' | 'decision-not-ready' | 'challenge-not-ready' | 'challenge-stale' | 'evidence-not-ready' | 'escalation-not-ready' | 'escalation-stale' | 'appeal-not-ready';
    constructor(code: 'support-balance' | 'proposal-not-found' | 'decision-not-found' | 'decision-cannot-vote' | 'decision-cannot-enact' | 'execution-not-ready' | 'case-action-not-ready' | 'wrong-chain' | 'unavailable' | 'simulation' | 'jury-not-ready' | 'stake-not-configured' | 'stake-ineligible' | 'stake-hidden-votes' | 'stake-juror-cap' | 'stake-total-cap' | 'stake-paused' | 'stake-court-limit' | 'identity-not-ready' | 'stake-not-ready' | 'decision-not-ready' | 'challenge-not-ready' | 'challenge-stale' | 'evidence-not-ready' | 'escalation-not-ready' | 'escalation-stale' | 'appeal-not-ready');
}
export type Kind = 'proposals' | 'votes';
export type Area = Kind | 'cases';
export declare const validId: (id: string) => boolean;
export declare function validAddress(value: string): value is HexAddress;
/** Explicit deployment configuration used by the shared domain readers. */
export type Profile = {
    chainId: ChainId;
    honey: Address;
    contracts: {
        agreement?: Address;
        conviction?: Address;
        decision?: Address;
    };
    jurySimulation: boolean;
    verifiedTestDao: boolean;
    adapter?: Address | undefined;
    stake?: {
        core: Address;
        courtId: string;
    } | undefined;
    appealKit?: Address | undefined;
    identityRegistry?: Address | undefined;
    evidenceFromBlock?: string | undefined;
    /** Trusted runtime pin of the jury-draw randomness source (never client input). Absent: draw steps stay unsupported. */
    drawRng?: Address | undefined;
};
