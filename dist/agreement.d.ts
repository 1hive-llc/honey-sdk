type HexAddress = `0x${string}`;
type ChainId = 100 | 10200 | 31337;
type ReadClient = {
    getBlockNumber(): Promise<bigint>;
    readContract<T = unknown>(request: {
        address: HexAddress;
        abi: readonly unknown[];
        functionName: string;
        args?: unknown[];
        blockNumber?: bigint;
    }): Promise<T>;
};
type Kind = 'configured-kleros-adapter' | 'legacy-celeste' | 'unknown';
export declare class AgreementLinkError extends Error {
}
type Setting = {
    settingId: string;
    arbitrator: HexAddress;
    kind: Kind;
    aragonAppFeesCashier: HexAddress;
    title: string;
    content: string;
};
export declare function readAgreementAtBlock(client: ReadClient, input: {
    proposalId?: string;
    adapter?: HexAddress;
}, chainId: ChainId, agreement: HexAddress, legacyCourt: HexAddress | undefined, selected: string | undefined, apps: {
    conviction: HexAddress;
    decision: HexAddress;
}): Promise<{
    data: {
        chainId: ChainId;
        blockNumber: string;
        agreement: `0x${string}`;
        currentSetting: Setting;
        action: {
            kind: "conviction" | "decision";
            app: `0x${string}`;
            appId: string;
            actionId: string;
            closed: boolean;
            collateralRequirementId: string;
            setting: Setting;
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
    };
    warnings: string[];
}>;
/** Locate the unique challenge event within a caller-provided bounded scan at a pinned block. */
export declare function readChallengeOpened(scan: (from: bigint, to: bigint) => Promise<readonly {
    actionId: bigint;
    challengeId: bigint;
    blockNumber: bigint;
}[]>, timestamp: (blockNumber: bigint) => Promise<bigint>, actionId: bigint, challengeId: bigint, fromBlock: bigint, blockNumber: bigint): Promise<string | null>;
export {};
