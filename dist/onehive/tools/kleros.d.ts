import { type ChainClient } from '../clients/chain.js';
import { type ChainId, type HexAddress } from '../schemas.js';
type KlerosStatusInput = {
    chainId: ChainId;
    core: HexAddress;
    expectedToken: HexAddress;
};
type KlerosStatusOutput = {
    chainId: ChainId;
    core: HexAddress;
    stakingToken: HexAddress;
    sortitionModule: HexAddress;
    stakeWeightStrategy: HexAddress;
    totalStakedRaw: string;
    honeyArbitrationFeesAccepted: boolean;
    paused: boolean;
    arbitrationPaused: boolean;
    codeHashes: Record<string, string>;
};
export declare function readKlerosStatus(input: KlerosStatusInput, suppliedClient?: ChainClient): Promise<KlerosStatusOutput>;
export { adapterAbi } from '../../kleros-abis.js';
type AdapterStatusInput = KlerosStatusInput & {
    adapter: HexAddress;
    agreement: HexAddress;
    disputeId?: string;
};
export declare function readKlerosAdapterStatus(input: AdapterStatusInput, suppliedClient?: ChainClient): Promise<{
    dispute?: {
        disputeId: string;
        coreDisputeId: string;
        finalised: boolean;
        agreementRuling: string | null;
    };
    adapter: `0x${string}`;
    agreement: `0x${string}`;
    arbitrationFeeRaw: string;
    chainId: ChainId;
    core: HexAddress;
    stakingToken: HexAddress;
    sortitionModule: HexAddress;
    stakeWeightStrategy: HexAddress;
    totalStakedRaw: string;
    honeyArbitrationFeesAccepted: boolean;
    paused: boolean;
    arbitrationPaused: boolean;
    codeHashes: Record<string, string>;
}>;
type StakeInput = KlerosStatusInput & {
    from: HexAddress;
    courtId: string;
    amount: string;
};
export declare function buildKlerosStakeTx(input: StakeInput, suppliedClient?: ChainClient): Promise<import("../schemas.js").TxPreview>;
