import { classicAbi } from './kleros-abis.js';
type HexAddress = `0x${string}`;
type ReadClient = {
    readContract<T = unknown>(request: {
        address: HexAddress;
        abi: readonly unknown[];
        functionName: string;
        args?: unknown[];
        blockNumber?: bigint;
    }): Promise<T>;
};
export declare class JuryReadError extends Error {
}
/** Read a seat using a caller-supplied reader bound to the desired block. */
export declare function readJuryVote(read: (request: {
    address: HexAddress;
    abi: typeof classicAbi;
    functionName: 'getVoteInfo';
    args: readonly [bigint, bigint, bigint];
}) => Promise<readonly [HexAddress, `0x${string}`, bigint, boolean]>, kit: HexAddress, coreId: bigint, roundId: bigint, seat: bigint): Promise<readonly [`0x${string}`, `0x${string}`, bigint, boolean]>;
export declare function observeJury(p: {
    jurySimulation: boolean;
}, client: ReadClient, link: {
    core: HexAddress;
    arbitrator: HexAddress;
    coreDispute: string;
    dispute: string;
    courtId: string;
    state: string;
    period: string;
}, account: HexAddress): Promise<{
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
export {};
