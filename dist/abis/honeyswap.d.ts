export declare const honeyswapRouter02Abi: readonly [{
    readonly type: "function";
    readonly name: "getAmountsOut";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "amountIn";
        readonly type: "uint256";
    }, {
        readonly name: "path";
        readonly type: "address[]";
    }];
    readonly outputs: readonly [{
        readonly name: "amounts";
        readonly type: "uint256[]";
    }];
}, {
    readonly type: "function";
    readonly name: "getAmountsIn";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "amountOut";
        readonly type: "uint256";
    }, {
        readonly name: "path";
        readonly type: "address[]";
    }];
    readonly outputs: readonly [{
        readonly name: "amounts";
        readonly type: "uint256[]";
    }];
}, {
    readonly type: "function";
    readonly name: "swapExactTokensForTokens";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "amountIn";
        readonly type: "uint256";
    }, {
        readonly name: "amountOutMin";
        readonly type: "uint256";
    }, {
        readonly name: "path";
        readonly type: "address[]";
    }, {
        readonly name: "to";
        readonly type: "address";
    }, {
        readonly name: "deadline";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly name: "amounts";
        readonly type: "uint256[]";
    }];
}, {
    readonly type: "function";
    readonly name: "swapTokensForExactTokens";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "amountOut";
        readonly type: "uint256";
    }, {
        readonly name: "amountInMax";
        readonly type: "uint256";
    }, {
        readonly name: "path";
        readonly type: "address[]";
    }, {
        readonly name: "to";
        readonly type: "address";
    }, {
        readonly name: "deadline";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly name: "amounts";
        readonly type: "uint256[]";
    }];
}];
export declare const honeyswapFactoryAbi: readonly [{
    readonly type: "function";
    readonly name: "getPair";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "tokenA";
        readonly type: "address";
    }, {
        readonly name: "tokenB";
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly name: "pair";
        readonly type: "address";
    }];
}];
export declare const honeyswapPairAbi: readonly [{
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
        readonly name: "token0";
        readonly type: "address";
    }];
}, {
    readonly type: "function";
    readonly name: "token1";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly name: "token1";
        readonly type: "address";
    }];
}];
