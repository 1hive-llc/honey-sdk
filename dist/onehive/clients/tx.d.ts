import type { ChainId, HexAddress, HexData, PolicyCheck, TxPreview } from '../schemas.js';
export type BuildTxPreviewInput = {
    chainId: ChainId;
    from?: HexAddress;
    to: HexAddress;
    value?: string;
    data: HexData;
    contractName: string;
    method: string;
    args?: Record<string, unknown>;
    humanSummary: string;
    checks?: PolicyCheck[];
    risk?: TxPreview['policy']['risk'];
};
export declare function buildTxPreview(input: BuildTxPreviewInput): TxPreview;
