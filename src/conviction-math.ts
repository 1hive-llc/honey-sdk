import { thresholdFromEffectiveSupply } from './calculations.js';

/** Display projections use real numbers; contract-style threshold arithmetic is in calculations.ts. */
function valid(alpha: number, ...values: number[]) {
  if (!Number.isFinite(alpha) || alpha < 0 || alpha >= 1 || values.some(v => !Number.isFinite(v) || v < 0)) throw new RangeError('Invalid conviction parameters.');
}

export function convictionAfter(alpha: number, initial: number, stake: number, blocks: number): number {
  valid(alpha, initial, stake, blocks);
  if (!Number.isSafeInteger(blocks)) throw new RangeError('Blocks must be a safe integer.');
  const decay = alpha ** blocks;
  const result = decay * initial + stake * (1 - decay) / (1 - alpha);
  if (!Number.isFinite(result)) throw new RangeError('Conviction exceeds numeric range.');
  return result;
}

export function maxConviction(alpha: number, amount: number): number {
  valid(alpha, amount);
  const result = amount / (1 - alpha);
  if (!Number.isFinite(result)) throw new RangeError('Conviction exceeds numeric range.');
  return result;
}

export function futureConviction(alpha: number, totalStake: number): number {
  return maxConviction(alpha, totalStake);
}

export function minimumStake(alpha: number, threshold: number): number {
  valid(alpha, threshold);
  return threshold * (1 - alpha);
}

/** Number of whole blocks at unchanged support, or null when never reached. */
export function blocksToPass(alpha: number, initial: number, stake: number, threshold: number): number | null {
  valid(alpha, initial, stake, threshold);
  if (initial >= threshold) return 0;
  const limit = maxConviction(alpha, stake);
  if (limit < threshold || (limit === threshold && alpha > 0)) return null;
  if (alpha === 0) return 1;
  const estimate = Math.log((limit - threshold) / (limit - initial)) / Math.log(alpha);
  if (!Number.isFinite(estimate) || estimate > Number.MAX_SAFE_INTEGER) return null;
  let blocks = Math.max(0, Math.ceil(estimate));
  while (blocks > 0 && convictionAfter(alpha, initial, stake, blocks - 1) >= threshold) blocks--;
  while (convictionAfter(alpha, initial, stake, blocks) < threshold) {
    if (blocks >= Number.MAX_SAFE_INTEGER) return null;
    blocks++;
  }
  return blocks;
}

/** Values as fractions of the effective supply's maximum conviction, limited to 0..1. */
export function normaliseConviction(alpha: number, effectiveSupply: number, current: number, future: number, threshold: number) {
  valid(alpha, effectiveSupply, current, future, threshold);
  const maximum = maxConviction(alpha, effectiveSupply);
  const fraction = (value: number) => maximum === 0 ? 0 : Math.min(1, value / maximum);
  return { current: fraction(current), future: fraction(future), threshold: fraction(threshold) };
}

/** Account conviction from its own allocation history, not its current share of total stake. */
export function accountConviction(alpha: number, changes: readonly { block: number; stake: number }[], currentBlock: number): number {
  valid(alpha, currentBlock);
  if (!Number.isSafeInteger(currentBlock)) throw new RangeError('Blocks must be safe integers.');
  let last = 0, stake = 0, conviction = 0;
  for (const change of changes) {
    valid(alpha, change.block, change.stake);
    if (!Number.isSafeInteger(change.block) || change.block < last || change.block > currentBlock) throw new RangeError('Stake changes must be ordered and no later than the current block.');
    conviction = convictionAfter(alpha, conviction, stake, change.block - last);
    last = change.block;
    stake = change.stake;
  }
  return convictionAfter(alpha, conviction, stake, currentBlock - last);
}

/** Account's fraction of current proposal conviction from its own stake history. */
export function accountConvictionShare(alpha: number, changes: readonly { block: number; stake: number }[], currentBlock: number, totalConviction: number): number {
  valid(alpha, totalConviction);
  const account = accountConviction(alpha, changes, currentBlock);
  return totalConviction === 0 ? 0 : Math.min(1, account / totalConviction);
}

/** Inputs are raw, same-block integer amounts; account conviction requires allocation history. */
export type ConvictionDisplayInputs = {
  requested: bigint; funds: bigint; effectiveSupply: bigint;
  decay: bigint; maxRatio: bigint; weight: bigint; base: bigint;
  currentConviction: bigint; totalStaked: bigint;
  accountConviction?: bigint;
  paused?: boolean;
};

/** Fractions are unbounded display values; null means there is no meaningful denominator or threshold. */
export function convictionDisplay(p: ConvictionDisplayInputs) {
  const { requested, funds, effectiveSupply, decay, maxRatio, weight, base, currentConviction, totalStaked, accountConviction: account, paused = false } = p;
  if (base <= 0n || decay < 0n || decay >= base || [requested, funds, effectiveSupply, maxRatio, weight, currentConviction, totalStaked, account ?? 0n].some(v => v < 0n) || (account !== undefined && account > currentConviction)) {
    throw new RangeError('Invalid conviction display inputs.');
  }
  const threshold = requested === 0n ? null : thresholdFromEffectiveSupply({ requested, funds, effectiveSupply, decay, maxRatio, weight, base });
  const overLimit = requested !== 0n && threshold === null;
  // Ratios avoid converting raw token amounts to imprecise token units.
  const ratio = (numerator: bigint, denominator: bigint): number | null => denominator === 0n ? null : Number(numerator) / Number(denominator);
  const denominator = effectiveSupply * base;
  const currentShare = ratio(currentConviction * (base - decay), denominator);
  const forecastShare = paused ? null : ratio(totalStaked, effectiveSupply);
  const neededShare = threshold === null ? null : ratio(threshold * (base - decay), denominator);
  const yoursShare = account === undefined ? null : ratio(account * (base - decay), denominator);
  const othersShare = account === undefined ? null : ratio((currentConviction - account) * (base - decay), denominator);
  const minimum = threshold === null ? null : (threshold * (base - decay)) / base + 1n;
  const extraSupportNeeded = minimum === null ? null : minimum > totalStaked ? minimum - totalStaked : 0n;
  let outcome: 'paused' | 'signalling' | 'overLimit' | 'passed' | 'mayPass' | 'wontPass';
  let blocks: number | null = null;
  if (paused) outcome = 'paused';
  else if (requested === 0n) outcome = 'signalling';
  else if (overLimit) outcome = 'overLimit';
  else if (currentConviction > threshold!) { outcome = 'passed'; blocks = 0; }
  else {
    // Normalising to the threshold keeps projection inputs finite for large raw values.
    const initial = ratio(currentConviction, threshold!)!;
    const stake = ratio(totalStaked * base, threshold! * (base - decay))!;
    const alpha = ratio(decay, base)!;
    // stake here is the convergence divided by threshold.
    const convergenceNumerator = totalStaked * base;
    const thresholdNumerator = threshold! * (base - decay);
    blocks = convergenceNumerator <= thresholdNumerator
      ? null : blocksToPass(alpha, initial, stake * (1 - alpha), 1);
    if (blocks === 0) blocks = 1; // Equality is not executable: CV requires conviction strictly above threshold.
    outcome = blocks === null ? 'wontPass' : 'mayPass';
  }
  return { currentShare, forecastShare, neededShare, yoursShare, othersShare, outcome, blocksToPass: blocks, extraSupportNeeded, overLimit };
}
