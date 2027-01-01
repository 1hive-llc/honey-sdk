import { type ChainClient } from '../clients/chain.js';
import { type ChainId, type HexAddress, type HexData, type OneHiveToolResult, type TxPreview } from '../schemas.js';
export type CelesteGetAgreementStateInput = {
    actionId?: string | number;
    signer?: HexAddress;
    disputableApp?: HexAddress;
    chainId?: ChainId;
};
export type CelesteSignAgreementTxInput = {
    settingId: string | number;
    from?: HexAddress;
    chainId?: ChainId;
};
export type CelesteChallengeActionTxInput = {
    actionId: string | number;
    settlementOfferHny: string;
    finishedEvidence: boolean;
    context: string;
    from?: HexAddress;
    chainId?: ChainId;
};
export type CelesteActionInput = {
    actionId: string | number;
    from?: HexAddress;
    chainId?: ChainId;
};
export type CelesteDisputeActionTxInput = {
    actionId: string | number;
    submitterFinishedEvidence: boolean;
    from?: HexAddress;
    chainId?: ChainId;
};
export type CelesteSubmitEvidenceTxInput = {
    actionId?: string | number;
    disputeId: string | number;
    evidence: string;
    finished: boolean;
    from?: HexAddress;
    chainId?: ChainId;
};
type AgreementActionState = {
    actionId: string;
    disputable: HexAddress;
    disputableActionId: string;
    collateralRequirementId: string;
    settingId: string;
    submitter: HexAddress;
    closed: boolean;
    context: HexData;
    lastChallengeId: string;
    lastChallengeActive: boolean;
    canChallenge: boolean;
    canClose: boolean;
    canSettle?: boolean;
    canClaimSettlement?: boolean;
    canDispute?: boolean;
};
type AgreementChallengeState = {
    challengeId: string;
    actionId: string;
    challenger: HexAddress;
    endDate: string;
    context: HexData;
    settlementOffer: string;
    stateCode: number;
    state: 'Waiting' | 'Settled' | 'Disputed' | 'Rejected' | 'Accepted' | 'Voided' | `Unknown(${number})`;
    submitterFinishedEvidence: boolean;
    challengerFinishedEvidence: boolean;
    disputeId: string;
    ruling: string;
    submitterArbitratorFeesToken?: HexAddress;
    submitterArbitratorFeesAmount?: string;
    challengerArbitratorFeesToken?: HexAddress;
    challengerArbitratorFeesAmount?: string;
};
type CollateralRequirementState = {
    disputable: HexAddress;
    collateralRequirementId: string;
    collateralToken: HexAddress;
    challengeDuration: string;
    actionAmount: string;
    challengeAmount: string;
};
export type AgreementStateOutput = {
    signer?: {
        address: HexAddress;
        lastSettingIdSigned: string;
        mustSign: boolean;
    };
    action?: AgreementActionState;
    challenge?: AgreementChallengeState;
    collateralRequirement?: CollateralRequirementState;
    collateralRiskWarnings: string[];
};
export type CelesteDeps = {
    client?: ChainClient;
    agreement?: HexAddress;
};
export declare function agreementAddress(address?: HexAddress): HexAddress;
export declare function readAgreementState(input: CelesteGetAgreementStateInput, deps?: CelesteDeps): Promise<OneHiveToolResult<AgreementStateOutput>>;
export declare function buildSignAgreementPreview(input: CelesteSignAgreementTxInput, deps?: CelesteDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function buildChallengeActionPreview(input: CelesteChallengeActionTxInput, deps?: CelesteDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function buildSettleActionPreview(input: CelesteActionInput, deps?: CelesteDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function buildDisputeActionPreview(input: CelesteDisputeActionTxInput, deps?: CelesteDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function buildSubmitEvidencePreview(input: CelesteSubmitEvidenceTxInput, deps?: CelesteDeps): Promise<OneHiveToolResult<TxPreview>>;
export declare function buildCloseActionPreview(input: CelesteActionInput, deps?: CelesteDeps): Promise<OneHiveToolResult<TxPreview>>;
export {};
