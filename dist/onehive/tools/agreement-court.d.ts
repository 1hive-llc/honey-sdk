import { type ChainClient } from '../clients/chain.js';
import { type ChainId, type HexAddress } from '../schemas.js';
export type AgreementCourtInput = {
    chainId?: ChainId;
    agreement?: HexAddress;
    proposalId?: string;
    voteId?: string;
    adapter?: HexAddress;
};
export declare function readAgreementCourtStatus(input: AgreementCourtInput, suppliedClient?: ChainClient, apps?: {
    conviction?: HexAddress;
    decision?: HexAddress;
}): Promise<import("../schemas.js").OneHiveToolResult<{
    chainId: 100 | 10200 | 31337;
    blockNumber: string;
    agreement: `0x${string}`;
    currentSetting: {
        settingId: string;
        arbitrator: `0x${string}`;
        kind: "configured-kleros-adapter" | "legacy-celeste" | "unknown";
        aragonAppFeesCashier: `0x${string}`;
        title: string;
        content: string;
    };
    action: {
        kind: "conviction" | "decision";
        app: `0x${string}`;
        appId: string;
        actionId: string;
        closed: boolean;
        collateralRequirementId: string;
        setting: {
            settingId: string;
            arbitrator: `0x${string}`;
            kind: "configured-kleros-adapter" | "legacy-celeste" | "unknown";
            aragonAppFeesCashier: `0x${string}`;
            title: string;
            content: string;
        };
        latestChallenge: {
            challengeId: string;
            challenger: `0x${string}`;
            active: boolean;
            stateCode: number;
            state: string;
            disputeId: string | null;
            agreementRuling: string | null;
            court: {
                currentCourtId: string;
                coreRuled: boolean;
                periodCode: number;
                period: string;
                core: `0x${string}`;
                coreDisputeId: string;
                finalised: boolean;
                adapterAgreementRuling: string | null;
            } | {
                currentCourtId: null;
                coreRuled: null;
                periodCode: null;
                period: null;
                core: `0x${string}`;
                coreDisputeId: string;
                finalised: boolean;
                adapterAgreementRuling: string | null;
            } | null;
        } | null;
        challengeState: string;
    } | null;
}>>;
