import { observeJury as readJury } from '../jury.js';
import { type ContractFunctionArgs } from 'viem';
import { classicAbi } from '../kleros-abis.js';
import type { ChainClient } from '../onehive/clients/chain.js';
import type { HexAddress } from '../onehive/schemas.js';
import { type Kind, type Profile } from './profile.js';
export declare const evidenceEvent: {
    readonly name: "EvidenceSubmitted";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "disputeId";
        readonly indexed: true;
    }, {
        readonly type: "address";
        readonly name: "submitter";
        readonly indexed: true;
    }, {
        readonly type: "bytes";
        readonly name: "evidence";
    }];
};
type EvidenceLog = {
    args: {
        submitter: HexAddress;
        evidence: `0x${string}`;
    };
    transactionHash: `0x${string}`;
    blockNumber?: bigint | null;
};
export type JuryDeps = {
    evidence: (adapter: HexAddress, dispute: bigint, fromBlock: bigint, toBlock: bigint) => Promise<EvidenceLog[]>;
    indexedEvidence?: (adapter: HexAddress, dispute: bigint, fromBlock: bigint, toBlock: bigint) => Promise<EvidenceLog[] | null>;
    simulateBallot: (kit: HexAddress, account: HexAddress, args: ContractFunctionArgs<typeof classicAbi, 'nonpayable', 'castVote'>, block: bigint) => Promise<void>;
};
export type JuryRequest = {
    kind: Kind;
    id: string;
    account: HexAddress;
};
export type Ballot = JuryRequest & {
    roundId: string;
    voteIds: string[];
    choice: 'refuse' | 'challenger' | 'submitter';
    justification: string;
};
export declare function readPartyEvidence(p: Profile, deps: JuryDeps, adapter: HexAddress, dispute: bigint, block: bigint): Promise<{
    status: "not-configured" | "unavailable" | "complete";
    items: {
        submitter: HexAddress;
        uri: string;
        transactionHash: string;
        block: string | null;
    }[];
}>;
export declare function observeJury(p: Profile, client: ChainClient, link: Parameters<typeof readJury>[2], account: HexAddress): Promise<{
    kit: `0x${string}`;
    coreId: bigint;
    core: `0x${string}`;
    courtId: string;
    timesPerPeriod: readonly [bigint, bigint, bigint, bigint];
    drawn: boolean;
    jury: {
        kitActive: boolean;
        roundId: string;
        period: string;
        hiddenVotes: boolean;
        paused: boolean;
        seats: {
            voteId: string;
            voted: boolean;
            choice: string | null;
        }[];
        canPreview: boolean;
        votesCast: string | null;
        totalSeats: string;
        stakeAtRiskRaw: string | null;
        feePoolRaw: string | null;
        feeToken: `0x${string}`;
        riskToken: `0x${string}` | null;
    };
}>;
export declare function previewBallot(input: Ballot, view: Awaited<ReturnType<typeof observeJury>>, deps: JuryDeps, block: bigint, chainId: Profile['chainId']): Promise<{
    coreId: string;
    simulation: string;
    method: string;
    from: `0x${string}`;
    to: `0x${string}`;
    gas: null;
    block: string;
    roundId: string;
    tx: {
        chainId: import("../onehive/schemas.js").ChainId;
        from: `0x${string}`;
        to: `0x${string}`;
        data: `0x${string}`;
        value: string;
    };
}>;
export {};
