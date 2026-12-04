import { z } from 'zod';
export declare const commands: z.ZodDiscriminatedUnion<[z.ZodObject<{
    targetRaw: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    courtId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
    core: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    honey: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    from: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    command: z.ZodLiteral<"approve-stake">;
}, z.core.$strict>, z.ZodObject<{
    targetRaw: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    courtId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
    core: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    honey: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    from: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    command: z.ZodLiteral<"stake">;
}, z.core.$strict>, z.ZodObject<{
    chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
    core: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    honey: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    from: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    command: z.ZodLiteral<"clear-stake-allowance">;
}, z.core.$strict>, z.ZodObject<{
    phase: z.ZodEnum<{
        staking: "staking";
        generating: "generating";
        drawing: "drawing";
    }>;
    chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
    core: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    honey: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    from: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    command: z.ZodLiteral<"pass-phase">;
}, z.core.$strict>, z.ZodObject<{
    iterations: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
    core: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    honey: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    from: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    command: z.ZodLiteral<"execute-delayed-stakes">;
}, z.core.$strict>, z.ZodObject<{
    beneficiary: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
    core: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    honey: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    from: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    command: z.ZodLiteral<"withdraw-leftover">;
}, z.core.$strict>, z.ZodObject<{
    agreement: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    adapter: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    classic: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    challengeId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    roundId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
    core: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    honey: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    from: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    command: z.ZodLiteral<"my-votes">;
}, z.core.$strict>, z.ZodObject<{
    iterations: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    agreement: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    adapter: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    classic: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    challengeId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    roundId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
    core: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    honey: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    from: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    command: z.ZodLiteral<"draw">;
}, z.core.$strict>, z.ZodObject<{
    period: z.ZodEnum<{
        vote: "vote";
        evidence: "evidence";
        appeal: "appeal";
    }>;
    agreement: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    adapter: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    classic: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    challengeId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    roundId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
    core: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    honey: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    from: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    command: z.ZodLiteral<"pass-period">;
}, z.core.$strict>, z.ZodObject<{
    voteIds: z.ZodArray<z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>>;
    choice: z.ZodEnum<{
        submitter: "submitter";
        challenger: "challenger";
        refuse: "refuse";
    }>;
    justification: z.ZodString;
    agreement: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    adapter: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    classic: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    challengeId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    roundId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
    core: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    honey: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    from: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    command: z.ZodLiteral<"vote">;
}, z.core.$strict>, z.ZodObject<{
    iterations: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    agreement: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    adapter: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    classic: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    challengeId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    roundId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
    core: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    honey: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    from: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    command: z.ZodLiteral<"execute-rewards">;
}, z.core.$strict>, z.ZodObject<{
    agreement: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    adapter: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    classic: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    challengeId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    roundId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
    core: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    honey: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    from: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    command: z.ZodLiteral<"execute-ruling">;
}, z.core.$strict>, z.ZodObject<{
    agreement: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    adapter: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    classic: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    challengeId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    roundId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
    core: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    honey: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    from: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    command: z.ZodLiteral<"resolve">;
}, z.core.$strict>, z.ZodObject<{
    agreement: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    adapter: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    classic: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    challengeId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    roundId: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
    chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
    core: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    honey: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    from: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
    command: z.ZodLiteral<"settlement">;
}, z.core.$strict>], "command">;
export type Command = z.infer<typeof commands>;
export type DisputeCommand = Extract<Command, {
    challengeId: bigint;
}>;
export type JurorOrPhaseCommand = Exclude<Command, DisputeCommand>;
