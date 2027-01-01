import { type Address, type Hex } from 'viem';
import type { CheckedTransaction } from './check-transaction.js';
import { type Deployment } from './deployments.js';
type Log = {
    address: Address;
    data: Hex;
    topics: readonly Hex[];
    removed?: boolean | undefined;
    transactionHash?: Hex | null | undefined;
    blockHash?: Hex | null | undefined;
};
type Receipt = {
    status: 'success' | 'reverted';
    logs: readonly Log[];
    transactionHash?: Hex | undefined;
    blockHash?: Hex | undefined;
    from?: Address | undefined;
    to?: Address | null | undefined;
};
/** A verified direct step transaction whose single pinned event advanced a different eligible period
 * or phase than the intent named. Callers that do not handle this explicitly keep refusing the receipt. */
export declare class ReceiptDivergence extends Error {
    readonly scope: 'period' | 'phase';
    readonly expected: number;
    readonly observed: number;
    readonly coreId?: string | undefined;
    constructor(scope: 'period' | 'phase', expected: number, observed: number, coreId?: string | undefined);
}
/** Refuse receipts without a matching event from the pinned emitting contract. */
export declare function checkReceipt(tx: CheckedTransaction, deployment: Deployment, receipt: Receipt): void;
export type AgreementAutoResolveOutcome = {
    status: 'resolved';
    disputeId: string;
    coreId: string;
} | {
    status: 'failed';
    disputeId: string;
    coreId: string;
    reason: Hex;
} | null;
/** Best-effort parse of KlerosAgreementAdapter v0.3.0 auto-resolution events in a deliverRuling receipt.
 * Returns null for v0.2.0 receipts (no event), spoofed emitters, ambiguous logs, or resolved events missing Agreement.Ruled. */
export declare function parseAgreementAutoResolve(receipt: Receipt, deployment: Deployment, coreId: string): AgreementAutoResolveOutcome;
export {};
