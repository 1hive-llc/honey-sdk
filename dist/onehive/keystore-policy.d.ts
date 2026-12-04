import type { ChainId, HexAddress, PolicyCheck, TxPreview } from './schemas.js';
export type KeystorePolicyAccount = {
    label?: string;
    address: HexAddress;
    allowedChainIds: ChainId[];
    allowedTargets?: HexAddress[];
    allowedSelectors?: string[];
    allowedMethods?: string[];
    maxValueWei?: string;
    maxRisk?: TxPreview['policy']['risk'];
};
export type KeystorePolicyFile = {
    version: 1;
    accounts: KeystorePolicyAccount[];
};
export declare function evaluateKeystorePolicy(input: {
    policy: KeystorePolicyFile;
    tx: TxPreview;
    account: HexAddress;
    selector?: string;
}): PolicyCheck[];
