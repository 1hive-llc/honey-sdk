export declare const uniswapV2PairAbi: readonly [{
    readonly type: "function";
    readonly name: "getReserves";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "reserve0";
        readonly type: "uint112";
    }, {
        readonly name: "reserve1";
        readonly type: "uint112";
    }, {
        readonly name: "blockTimestampLast";
        readonly type: "uint32";
    }];
}, {
    readonly type: "function";
    readonly name: "token0";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly type: "function";
    readonly name: "token1";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}];
