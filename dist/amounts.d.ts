type HexAddress = `0x${string}`;
export declare const KNOWN_TOKEN_DECIMALS: {
    readonly [x: string]: 18;
};
export declare function knownTokenDecimals(token: HexAddress): number;
export declare function parseKnownTokenAmount(amount: string, token: HexAddress): bigint;
export declare function parseHnyAmount(amount: string): bigint;
export declare function parseWxDaiAmount(amount: string): bigint;
export {};
