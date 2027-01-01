export declare const celesteRegistryAbi: readonly [{
    readonly type: "function";
    readonly name: "stakeFor";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_user";
        readonly type: "address";
    }, {
        readonly name: "_amount";
        readonly type: "uint256";
    }, {
        readonly name: "_data";
        readonly type: "bytes";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "unstake";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_amount";
        readonly type: "uint256";
    }, {
        readonly name: "_data";
        readonly type: "bytes";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "activate";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_amount";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "deactivate";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_amount";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "balanceOf";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_user";
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "activeBalanceOf";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_user";
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}];
