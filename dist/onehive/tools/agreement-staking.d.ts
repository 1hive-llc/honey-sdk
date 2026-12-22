import type { ChainClient } from '../clients/chain.js';
import { type ChainId, type HexAddress } from '../schemas.js';
export type AgreementRetrieveInput = {
    from: HexAddress;
    amountHny: string;
    chainId?: ChainId;
};
export declare function buildAgreementRetrievePreview(input: AgreementRetrieveInput, client: ChainClient, addresses: {
    agreement: HexAddress;
    token: HexAddress;
}): Promise<import("../schemas.js").OneHiveToolResult<import("../schemas.js").TxPreview>>;
