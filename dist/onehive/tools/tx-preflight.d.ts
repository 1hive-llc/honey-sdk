import { type ChainClient } from '../clients/chain.js';
import type { CheckedTransaction } from '../../check-transaction.js';
import { type TxPolicyContext } from '../policy.js';
import type { ChainId, HexAddress, PolicyCheck, TxPreview } from '../schemas.js';
export declare function cloneTxPreview(tx: TxPreview): TxPreview;
export type SelectorVerification = {
    abiLockStatus: 'match' | 'missing' | 'mismatch';
    methodSelectorKnown: boolean;
    decodedMethodMatches: boolean;
    selector?: string;
    lockedMethod?: string;
    additionalAllowlistedTargets?: HexAddress[];
};
export type SubmitPreflightResult = {
    tx: TxPreview;
    checks: PolicyCheck[];
    selector: SelectorVerification;
    activeChainId: ChainId | number;
    checked?: CheckedTransaction;
};
export declare function simulateContractPreviewWithPolicy(input: {
    client: ChainClient;
    preview: TxPreview;
    abi: readonly unknown[];
    functionName: string;
    args: unknown[];
    account: HexAddress;
    policy?: Partial<TxPolicyContext>;
}): Promise<TxPreview>;
export declare function preflightSubmitPreview(input: {
    tx: TxPreview;
    signerMode?: 'safe' | 'walletconnect' | 'ledger' | 'dev-private-key' | 'keystore' | 'external-signer' | 'signer-daemon';
    check: (tx: TxPreview) => Promise<CheckedTransaction>;
}): Promise<SubmitPreflightResult>;
