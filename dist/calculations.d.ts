/** Contract-style threshold with integer rounding. Supply all values at the same pinned block. */
export declare function convictionThreshold(p: {
    requested: bigint;
    funds: bigint;
    maxRatio: bigint;
    weight: bigint;
    decay: bigint;
    base: bigint;
    totalStaked: bigint;
    tokenSupply: bigint;
    minStakePercentage: bigint;
    percentageBase: bigint;
}): bigint | null;
/** Replace an account's allocation and return the proposal support before and after. */
export declare function supportAfterChange(total: bigint, accountBefore: bigint, accountAfter: bigint): {
    totalBefore: bigint;
    totalAfter: bigint;
    accountBefore: bigint;
    accountAfter: bigint;
};
/** Difference between target and current stake in raw token units. */
export declare function stakeDelta(target: bigint, current: bigint): bigint;
/** Appeal funding target using the contract's 10,000-point multiplier base. */
export declare function appealFundingTarget(base: bigint, multiplier: bigint): bigint;
/** Threshold with an already calculated effective supply and contract-scaled parameters. */
export declare function thresholdFromEffectiveSupply(p: {
    requested: bigint;
    funds: bigint;
    effectiveSupply: bigint;
    decay: bigint;
    maxRatio: bigint;
    weight: bigint;
    base: bigint;
}): bigint | null;
