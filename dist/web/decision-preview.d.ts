import type { ChainClient } from '../onehive/clients/chain.js';
import type { HexAddress } from '../onehive/schemas.js';
import { type Profile } from './profile.js';
export type DecisionVotePreviewInput = {
    id: string;
    account: HexAddress;
    supports: boolean;
    principal?: HexAddress | undefined;
};
export declare function previewDecisionVote(p: Profile, input: DecisionVotePreviewInput, client: ChainClient): Promise<{
    id: string;
    account: `0x${string}`;
    supports: boolean;
    simulation: "success";
    tx: {
        chainId: import("../onehive/schemas.js").ChainId;
        from: `0x${string}` | undefined;
        to: `0x${string}`;
        data: `0x${string}`;
        value: string;
    };
    submitted: false;
}>;
export type DecisionExecutePreviewInput = {
    id: string;
    account: HexAddress;
    executionScript: string;
};
export declare function previewDecisionExecution(p: Profile, input: DecisionExecutePreviewInput, client: ChainClient): Promise<{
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
