/** Contract-style threshold with integer rounding. Supply all values at the same pinned block. */
export function convictionThreshold(p) {
    const { requested, funds, maxRatio, weight, decay, base, totalStaked, tokenSupply, minStakePercentage, percentageBase } = p;
    if (base <= 0n || percentageBase <= 0n || decay < 0n || decay >= base || funds < 0n || [requested, maxRatio, weight, totalStaked, tokenSupply, minStakePercentage].some(x => x < 0n))
        throw new RangeError('Invalid threshold parameters.');
    if (maxRatio * funds <= requested * base)
        return null;
    const denominator = (maxRatio << 64n) / base - (requested << 64n) / funds;
    const squared = denominator * denominator >> 64n;
    if (squared === 0n)
        throw new RangeError('Threshold denominator rounds to zero.');
    const minimum = tokenSupply * minStakePercentage / percentageBase;
    const activeStake = totalStaked < minimum ? minimum : totalStaked;
    return (((weight << 128n) / base / squared) * base / (base - decay) * activeStake) >> 64n;
}
/** Replace an account's allocation and return the proposal support before and after. */
export function supportAfterChange(total, accountBefore, accountAfter) {
    if (total < 0n || accountBefore < 0n || accountAfter < 0n || accountBefore > total)
        throw new RangeError('Invalid support amounts.');
    return { totalBefore: total, totalAfter: total - accountBefore + accountAfter, accountBefore, accountAfter };
}
/** Difference between target and current stake in raw token units. */
export function stakeDelta(target, current) {
    return target - current;
}
/** Appeal funding target using the contract's 10,000-point multiplier base. */
export function appealFundingTarget(base, multiplier) {
    return base + base * multiplier / 10000n;
}
/** Threshold with an already calculated effective supply and contract-scaled parameters. */
export function thresholdFromEffectiveSupply(p) {
    return convictionThreshold({ ...p, totalStaked: p.effectiveSupply, tokenSupply: 0n, minStakePercentage: 0n, percentageBase: 1n });
}
