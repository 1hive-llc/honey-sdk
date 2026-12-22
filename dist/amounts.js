import { parseUnits } from 'viem';
import { TOKENS } from './addresses.js';
export const KNOWN_TOKEN_DECIMALS = {
    [TOKENS.HNY.toLowerCase()]: 18,
    [TOKENS.WXDAI.toLowerCase()]: 18
};
export function knownTokenDecimals(token) {
    return KNOWN_TOKEN_DECIMALS[token.toLowerCase()] ?? 18;
}
export function parseKnownTokenAmount(amount, token) {
    return parseUnits(amount, knownTokenDecimals(token));
}
export function parseHnyAmount(amount) {
    return parseKnownTokenAmount(amount, TOKENS.HNY);
}
export function parseWxDaiAmount(amount) {
    return parseKnownTokenAmount(amount, TOKENS.WXDAI);
}
