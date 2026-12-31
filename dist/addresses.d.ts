type HexAddress = `0x${string}`;
export declare const CHAINS: {
    readonly gnosis: {
        readonly id: 100;
        readonly name: "Gnosis Chain";
        readonly nativeCurrency: "xDAI";
        readonly rpcEnv: "GNOSIS_RPC_URL";
        readonly explorerEnv: "GNOSIS_EXPLORER";
    };
    readonly chiado: {
        readonly id: 10200;
        readonly name: "Chiado Testnet";
        readonly nativeCurrency: "xDAI";
        readonly rpcEnv: "CHIADO_RPC_URL";
        readonly explorerEnv: "CHIADO_EXPLORER";
    };
    readonly localFork: {
        readonly id: 31337;
        readonly name: "Local Gnosis Fork";
        readonly nativeCurrency: "xDAI";
        readonly rpcEnv: "FORK_RPC_URL";
        readonly explorerEnv: "FORK_EXPLORER";
    };
};
export declare const TOKENS: {
    readonly HNY: "0x71850b7E9Ee3f13Ab46d67167341E4bDc905Eef9";
    readonly HNY_MAINNET_ETH: "0xc3589F56B6869824804A5EA29F2c9886Af1B0FcE";
    readonly WXDAI: "0xe91D153E0b41518A2Ce8Dd3D7944Fa863463a97d";
};
export declare const HONEYSWAP: {
    readonly FACTORY: "0xA818b4F111Ccac7AA31D0BCc0806d64F2E0737D7";
    readonly ROUTER: "0x1C232F01118CB8B424793ae03F870aa7D0ac7f77";
};
export declare const ONEHIVE: {
    readonly DAO_KERNEL: "0x8ccbeab14b5ac4a431fffc39f4bec4089020a155";
    readonly ACL: "0xbc4fb635636b81e60a4e356c4dceb53cac507d03";
    readonly CONVICTION_VOTING: "0x0b21081c6f8b1990f53fc76279cc41ba22d7afe2";
    readonly DISPUTABLE_VOTING: "0xfbd0b2726070a9d6aff6d7216c9e9340eae68b2a";
    readonly AGREEMENT: "0x59a15718992a42082ab2306bc6cbd662958a178c";
    readonly HOOKED_TOKEN_MANAGER: "0xed062e26c8f41a9088d060156edc7fc6c17d5825";
    readonly AGENT_VAULT: "0x4ba7362f9189572cbb1216819a45aba0d0b2d1cb";
    readonly HONEY_STAKING: "0x0e25b918c9fb2fea5d42011d1f4b9f8c61b453e7";
    readonly PRICE_ORACLE: "0x6f38D112b13eda1E3abAFC61E296Be2E27F15071";
    readonly FEES_UPDATER: "0xeb24f7001437188baF2D5Ef0b0FcFadAD4564517";
    readonly COLLATERAL_UPDATER: "0xc08fbc829A879470C15916Aad14e85905E6Ab901";
};
export declare const CELESTE: {
    readonly COURT: "0x44E4fCFed14E1285c9e0F6eae77D5fDd0F196f85";
    readonly DISPUTE: "0xeC7904e20b69F60966D6c6b9DC534355614dd922";
    readonly REGISTRY: "0x8C9968a2b16bc1cD0eaD74F5eeF25E899e795501";
    readonly TREASURY: "0xeac1dc5ccF09E2b816F9544878CD513728Fa6af7";
    readonly SUBSCRIPTIONS: "0x4e4EA6845d7656d569DC4CCC7b68Bb3023720837";
};
export declare const CELESTE_UNVERIFIED: {
    readonly VOTING_WIKI_TRUNCATED: "0x1a0d15f1f6d90C2b71EbA3859a1F30c91E5af9b";
};
export declare const ALLOWLISTED_WRITE_TARGETS: Set<`0x${string}`>;
export declare function isAllowlistedWriteTarget(address: HexAddress, additionalAllowlistedTargets?: Iterable<HexAddress>): boolean;
type AddressReferenceFile = {
    tokens?: Record<string, string | null>;
    honeyswap?: Record<string, string | null>;
    onehive?: Record<string, string | null>;
    celeste?: Record<string, string | null>;
};
type AddressReferenceSection = keyof AddressReferenceFile;
export declare function isReferenceHexAddress(value: unknown): value is HexAddress;
export declare function referenceAddress(section: AddressReferenceSection, key: string, fallback: HexAddress): HexAddress;
export {};
