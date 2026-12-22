import { type Address } from 'viem';
import { type Kind, type Profile } from './profile.js';
import type { StakeDeps } from './stake.js';
export type PartyEvidenceQuote = {
    kind: Kind;
    id: string;
    account: Address;
};
export type PartyEvidencePreview = PartyEvidenceQuote & {
    blockHash?: string | undefined;
    reference: string;
};
export declare function queryPartyEvidence(p: Profile, input: PartyEvidenceQuote | PartyEvidencePreview, rpc: StakeDeps): Promise<{
    kind: Kind;
    id: string;
    account: `0x${string}`;
    blockHash: `0x${string}`;
    actionId: string;
    role: string;
    period: "vote" | "evidence" | "commit" | "appeal" | "execution";
} | {
    disputeId: string;
    tx: {
        chainId: import("../onehive/schemas.js").ChainId;
        from: `0x${string}`;
        to: `0x${string}`;
        data: `0x${string}`;
        value: string;
    };
    submitted: false;
    byteLength: number;
    kind: Kind;
    id: string;
    account: `0x${string}`;
    blockHash: `0x${string}`;
    actionId: string;
    role: string;
    period: "vote" | "evidence" | "commit" | "appeal" | "execution";
}>;
