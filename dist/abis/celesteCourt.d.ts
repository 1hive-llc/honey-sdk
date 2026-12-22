export declare const celesteCourtAbi: readonly [{
    readonly type: "function";
    readonly name: "getCurrentTermId";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint64";
    }];
}, {
    readonly type: "function";
    readonly name: "getNeededTermTransitions";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint64";
    }];
}, {
    readonly type: "function";
    readonly name: "getTermDuration";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint64";
    }];
}, {
    readonly type: "function";
    readonly name: "getVoting";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly type: "function";
    readonly name: "getDisputeManager";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly type: "function";
    readonly name: "heartbeat";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_maxRequestedTransitions";
        readonly type: "uint64";
    }];
    readonly outputs: readonly [];
}];
