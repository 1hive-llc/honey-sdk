import { type Abi, type Address, type ContractFunctionArgs, type ContractFunctionName, type ContractFunctionReturnType, type Hex } from 'viem';
import { z } from 'zod';
export declare class CourtError extends Error {
}
export declare class MissingRead extends CourtError {
    readonly request: {
        to: Address;
        data: Hex;
        method: string;
        blockHash: string;
    };
    constructor(request: {
        to: Address;
        data: Hex;
        method: string;
        blockHash: string;
    });
}
export declare function requireThat(condition: unknown, message: string): asserts condition;
export declare const address: z.ZodPipe<z.ZodString, z.ZodTransform<`0x${string}`, string>>;
export declare const chainId: z.ZodUnion<readonly [z.ZodLiteral<31337>, z.ZodLiteral<100>, z.ZodLiteral<10200>]>;
export declare const uint: z.ZodPipe<z.ZodString, z.ZodTransform<bigint, string>>;
type ReadFn<A extends Abi> = ContractFunctionName<A, 'view' | 'pure'>;
export declare class Snapshot {
    readonly block: {
        chainId: 100 | 10200 | 31337;
        blockNumber: string;
        blockHash: string;
        timestamp: string;
    };
    private readonly results;
    constructor(input: unknown);
    read<const A extends Abi, F extends ReadFn<A>>(abi: A, to: Address, name: F, args: ContractFunctionArgs<A, 'view' | 'pure', F> & readonly unknown[]): ContractFunctionReturnType<A, 'view' | 'pure', F>;
}
export {};
