import { z } from 'zod';
import { type PublicClient } from 'viem';
declare const fullSchema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<1>;
    kind: z.ZodEnum<{
        "local-fork": "local-fork";
        "loader-fixture": "loader-fixture";
    }>;
    chainId: z.ZodNumber;
    rpcUrl: z.ZodString;
    sourceFork: z.ZodObject<{
        chainId: z.ZodNumber;
        blockNumber: z.ZodNumber;
        blockHash: z.ZodString;
    }, z.core.$strip>;
    seedCheckpoint: z.ZodObject<{
        blockNumber: z.ZodNumber;
        blockHash: z.ZodString;
        timestamp: z.ZodNumber;
    }, z.core.$strip>;
    contracts: z.ZodObject<{
        Kernel: z.ZodString;
        ConvictionVoting: z.ZodString;
        DecisionVoting: z.ZodString;
        Agreement: z.ZodString;
        KlerosAgreementAdapter: z.ZodString;
        KlerosCore: z.ZodString;
        DisputeKit: z.ZodString;
        OptimisticIdentityRegistry: z.ZodString;
        IdentityRegistryEligibility: z.ZodString;
        DemoHoney: z.ZodString;
    }, z.core.$strip>;
    court: z.ZodObject<{
        keeperCourtId: z.ZodNumber;
        adapterFromBlock: z.ZodNumber;
    }, z.core.$strip>;
    seed: z.ZodObject<{
        convictionProposalIds: z.ZodArray<z.ZodNumber>;
        decisionVoteIds: z.ZodArray<z.ZodNumber>;
        linkedCase: z.ZodObject<{
            proposalId: z.ZodNumber;
            agreementActionId: z.ZodNumber;
            challengeId: z.ZodNumber;
            coreDisputeId: z.ZodNumber;
        }, z.core.$strip>;
        identityApplicationIds: z.ZodArray<z.ZodNumber>;
    }, z.core.$strip>;
    actors: z.ZodObject<{
        proposer: z.ZodString;
        challenger: z.ZodString;
        verifiedKeeper: z.ZodString;
        pendingApplicant: z.ZodString;
    }, z.core.$strip>;
}, z.core.$strip>;
declare const schema: z.ZodUnion<readonly [z.ZodObject<{
    schemaVersion: z.ZodLiteral<1>;
    kind: z.ZodEnum<{
        "local-fork": "local-fork";
        "loader-fixture": "loader-fixture";
    }>;
    chainId: z.ZodNumber;
    rpcUrl: z.ZodString;
    sourceFork: z.ZodObject<{
        chainId: z.ZodNumber;
        blockNumber: z.ZodNumber;
        blockHash: z.ZodString;
    }, z.core.$strip>;
    seedCheckpoint: z.ZodObject<{
        blockNumber: z.ZodNumber;
        blockHash: z.ZodString;
        timestamp: z.ZodNumber;
    }, z.core.$strip>;
    contracts: z.ZodObject<{
        Kernel: z.ZodString;
        ConvictionVoting: z.ZodString;
        DecisionVoting: z.ZodString;
        Agreement: z.ZodString;
        KlerosAgreementAdapter: z.ZodString;
        KlerosCore: z.ZodString;
        DisputeKit: z.ZodString;
        OptimisticIdentityRegistry: z.ZodString;
        IdentityRegistryEligibility: z.ZodString;
        DemoHoney: z.ZodString;
    }, z.core.$strip>;
    court: z.ZodObject<{
        keeperCourtId: z.ZodNumber;
        adapterFromBlock: z.ZodNumber;
    }, z.core.$strip>;
    seed: z.ZodObject<{
        convictionProposalIds: z.ZodArray<z.ZodNumber>;
        decisionVoteIds: z.ZodArray<z.ZodNumber>;
        linkedCase: z.ZodObject<{
            proposalId: z.ZodNumber;
            agreementActionId: z.ZodNumber;
            challengeId: z.ZodNumber;
            coreDisputeId: z.ZodNumber;
        }, z.core.$strip>;
        identityApplicationIds: z.ZodArray<z.ZodNumber>;
    }, z.core.$strip>;
    actors: z.ZodObject<{
        proposer: z.ZodString;
        challenger: z.ZodString;
        verifiedKeeper: z.ZodString;
        pendingApplicant: z.ZodString;
    }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
    schemaVersion: z.ZodLiteral<1>;
    chainId: z.ZodNumber;
    rpcUrl: z.ZodString;
    sourceFork: z.ZodObject<{
        chainId: z.ZodNumber;
        blockNumber: z.ZodNumber;
        blockHash: z.ZodString;
    }, z.core.$strip>;
    seedCheckpoint: z.ZodObject<{
        blockNumber: z.ZodNumber;
        blockHash: z.ZodString;
        timestamp: z.ZodNumber;
    }, z.core.$strip>;
    court: z.ZodObject<{
        keeperCourtId: z.ZodNumber;
        adapterFromBlock: z.ZodNumber;
    }, z.core.$strip>;
    kind: z.ZodLiteral<"fork-read-checkpoint">;
    contracts: z.ZodObject<{
        DecisionVoting: z.ZodString;
        ConvictionVoting: z.ZodString;
        Agreement: z.ZodString;
        DisputeKit: z.ZodString;
        Kernel: z.ZodString;
        KlerosAgreementAdapter: z.ZodString;
        KlerosCore: z.ZodString;
        ForkHoney: z.ZodString;
    }, z.core.$strip>;
    seed: z.ZodObject<{
        convictionProposalIds: z.ZodArray<z.ZodNumber>;
        decisionVoteIds: z.ZodArray<z.ZodNumber>;
        linkedCase: z.ZodObject<{
            proposalId: z.ZodNumber;
            agreementActionId: z.ZodNumber;
            challengeId: z.ZodNumber;
            coreDisputeId: z.ZodNumber;
        }, z.core.$strip>;
    }, z.core.$strip>;
    actors: z.ZodObject<{
        challenger: z.ZodString;
        proposer: z.ZodString;
    }, z.core.$strip>;
    adapterEvent: z.ZodObject<{
        transactionHash: z.ZodString;
        blockHash: z.ZodString;
        logIndex: z.ZodNumber;
    }, z.core.$strip>;
}, z.core.$strip>]>;
export type FullManifest = z.infer<typeof fullSchema>;
export type Manifest = z.infer<typeof schema>;
export declare function parseManifest(value: unknown): Manifest;
export type ForkClient = {
    chainId(): Promise<number>;
    blockHash(block: bigint): Promise<string | null>;
    code(address: `0x${string}`, block: bigint): Promise<string | undefined>;
    event?(adapter: `0x${string}`, event: {
        transactionHash: string;
        blockHash: string;
        logIndex: number;
    }, from: bigint, to: bigint, coreId: bigint): Promise<boolean>;
    kit(core: `0x${string}`, dispute: bigint, block: bigint): Promise<string | undefined>;
};
type EventLog = {
    address: string;
    transactionHash: string | null;
    blockHash: string | null;
    logIndex: number | null;
    topics: readonly string[];
    data: string;
};
export declare function matchesAdapterEvent(log: EventLog, adapter: string, event: {
    transactionHash: string;
    blockHash: string;
    logIndex: number;
}, disputeId: bigint, coreId: bigint): boolean;
export declare function forkReader(client: PublicClient): ForkClient;
export declare function validateFork(m: Manifest, makeClient: (url: string) => ForkClient): Promise<{
    appealKit?: string;
    warnings: string[];
}>;
export {};
