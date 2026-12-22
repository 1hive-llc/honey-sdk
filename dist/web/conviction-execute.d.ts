import type { ChainClient } from '../onehive/clients/chain.js';
import type { HexAddress } from '../onehive/schemas.js';
import { type Profile } from './profile.js';
export type ConvictionExecuteInput = {
    id: string;
    account: HexAddress;
};
export declare function previewConvictionExecution(p: Profile, input: ConvictionExecuteInput, client: ChainClient): Promise<{
    id: string;
    account: `0x${string}`;
    tx: {
        chainId: import("../onehive/schemas.js").ChainId;
        from: `0x${string}` | undefined;
        to: `0x${string}`;
        data: `0x${string}`;
        value: string;
    };
    submitted: false;
}>;
