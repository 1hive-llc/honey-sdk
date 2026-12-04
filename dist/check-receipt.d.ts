import { type Address, type Hex } from 'viem';
import type { CheckedTransaction } from './check-transaction.js';
import { type Deployment } from './deployments.js';
type Log = {
    address: Address;
    data: Hex;
    topics: readonly Hex[];
};
/** Refuse receipts without a matching event from the pinned emitting contract. */
export declare function checkReceipt(tx: CheckedTransaction, deployment: Deployment, receipt: {
    status: 'success' | 'reverted';
    logs: readonly Log[];
}): void;
export {};
