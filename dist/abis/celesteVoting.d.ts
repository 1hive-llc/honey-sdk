export declare const celesteVotingAbi: readonly [{
    readonly type: "function";
    readonly name: "commit";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_voteId";
        readonly type: "uint256";
    }, {
        readonly name: "_commitment";
        readonly type: "bytes32";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "reveal";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_voteId";
        readonly type: "uint256";
    }, {
        readonly name: "_voter";
        readonly type: "address";
    }, {
        readonly name: "_outcome";
        readonly type: "uint8";
    }, {
        readonly name: "_salt";
        readonly type: "bytes32";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "isValidOutcome";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_voteId";
        readonly type: "uint256";
    }, {
        readonly name: "_outcome";
        readonly type: "uint8";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly type: "function";
    readonly name: "getMaxAllowedOutcome";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_voteId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "uint8";
    }];
}];
