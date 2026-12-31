export declare const celesteDisputeManagerAbi: readonly [{
    readonly type: "function";
    readonly name: "createAppeal";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_disputeId";
        readonly type: "uint256";
    }, {
        readonly name: "_roundId";
        readonly type: "uint256";
    }, {
        readonly name: "_ruling";
        readonly type: "uint8";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "confirmAppeal";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_disputeId";
        readonly type: "uint256";
    }, {
        readonly name: "_roundId";
        readonly type: "uint256";
    }, {
        readonly name: "_ruling";
        readonly type: "uint8";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "settleReward";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_disputeId";
        readonly type: "uint256";
    }, {
        readonly name: "_roundId";
        readonly type: "uint256";
    }, {
        readonly name: "_juror";
        readonly type: "address";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "getDispute";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_disputeId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly name: "subject";
        readonly type: "address";
    }, {
        readonly name: "possibleRulings";
        readonly type: "uint8";
    }, {
        readonly name: "state";
        readonly type: "uint8";
    }, {
        readonly name: "finalRuling";
        readonly type: "uint8";
    }, {
        readonly name: "lastRoundId";
        readonly type: "uint256";
    }, {
        readonly name: "createTermId";
        readonly type: "uint64";
    }];
}, {
    readonly type: "function";
    readonly name: "getNextRoundDetails";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_disputeId";
        readonly type: "uint256";
    }, {
        readonly name: "_roundId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly name: "nextRoundStartTerm";
        readonly type: "uint64";
    }, {
        readonly name: "nextRoundJurorsNumber";
        readonly type: "uint64";
    }, {
        readonly name: "newDisputeState";
        readonly type: "uint8";
    }, {
        readonly name: "feeToken";
        readonly type: "address";
    }, {
        readonly name: "totalFees";
        readonly type: "uint256";
    }, {
        readonly name: "jurorFees";
        readonly type: "uint256";
    }, {
        readonly name: "appealDeposit";
        readonly type: "uint256";
    }, {
        readonly name: "confirmAppealDeposit";
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "getJuror";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_disputeId";
        readonly type: "uint256";
    }, {
        readonly name: "_roundId";
        readonly type: "uint256";
    }, {
        readonly name: "_juror";
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly name: "weight";
        readonly type: "uint64";
    }, {
        readonly name: "rewarded";
        readonly type: "bool";
    }];
}];
