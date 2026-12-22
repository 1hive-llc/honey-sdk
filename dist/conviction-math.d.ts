export declare function convictionAfter(alpha: number, initial: number, stake: number, blocks: number): number;
export declare function maxConviction(alpha: number, amount: number): number;
export declare function futureConviction(alpha: number, totalStake: number): number;
export declare function minimumStake(alpha: number, threshold: number): number;
/** Number of whole blocks at unchanged support, or null when never reached. */
export declare function blocksToPass(alpha: number, initial: number, stake: number, threshold: number): number | null;
/** Values as fractions of the effective supply's maximum conviction, limited to 0..1. */
export declare function normaliseConviction(alpha: number, effectiveSupply: number, current: number, future: number, threshold: number): {
    current: number;
    future: number;
    threshold: number;
};
/** Account conviction from its own allocation history, not its current share of total stake. */
export declare function accountConviction(alpha: number, changes: readonly {
    block: number;
    stake: number;
}[], currentBlock: number): number;
/** Account's fraction of current proposal conviction from its own stake history. */
export declare function accountConvictionShare(alpha: number, changes: readonly {
    block: number;
    stake: number;
}[], currentBlock: number, totalConviction: number): number;
/** Inputs are raw, same-block integer amounts; account conviction requires allocation history. */
export type ConvictionDisplayInputs = {
    requested: bigint;
    funds: bigint;
    effectiveSupply: bigint;
    decay: bigint;
    maxRatio: bigint;
    weight: bigint;
    base: bigint;
    currentConviction: bigint;
    totalStaked: bigint;
    accountConviction?: bigint;
    paused?: boolean;
};
/** Fractions are unbounded display values; null means there is no meaningful denominator or threshold. */
export declare function convictionDisplay(p: ConvictionDisplayInputs): {
    currentShare: number | null;
    forecastShare: number | null;
    neededShare: number | null;
    yoursShare: number | null;
    othersShare: number | null;
    outcome: "paused" | "signalling" | "overLimit" | "passed" | "mayPass" | "wontPass";
    blocksToPass: number | null;
    extraSupportNeeded: bigint | null;
    overLimit: boolean;
};
