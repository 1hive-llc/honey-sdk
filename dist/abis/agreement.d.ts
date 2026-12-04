export declare const agreementChallengeStates: readonly ["Waiting", "Settled", "Disputed", "Rejected", "Accepted", "Voided"];
export declare const agreementResolutionAbi: readonly [{
    readonly name: "getSetting";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "settingId";
    }];
    readonly outputs: readonly [{
        readonly type: "address";
        readonly name: "arbitrator";
    }, {
        readonly type: "address";
        readonly name: "cashier";
    }, {
        readonly type: "string";
        readonly name: "title";
    }, {
        readonly type: "bytes";
        readonly name: "content";
    }];
}, {
    readonly name: "resolve";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "disputeId";
    }];
    readonly outputs: readonly [];
}];
export declare const agreementAbi: readonly [{
    readonly type: "event";
    readonly name: "Signed";
    readonly inputs: readonly [{
        readonly name: "signer";
        readonly type: "address";
        readonly indexed: true;
    }, {
        readonly name: "settingId";
        readonly type: "uint256";
        readonly indexed: false;
    }];
}, {
    readonly type: "event";
    readonly name: "ActionSubmitted";
    readonly inputs: readonly [{
        readonly name: "actionId";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "disputable";
        readonly type: "address";
        readonly indexed: true;
    }];
}, {
    readonly type: "event";
    readonly name: "ActionClosed";
    readonly inputs: readonly [{
        readonly name: "actionId";
        readonly type: "uint256";
        readonly indexed: true;
    }];
}, {
    readonly type: "event";
    readonly name: "ActionChallenged";
    readonly inputs: readonly [{
        readonly name: "actionId";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "challengeId";
        readonly type: "uint256";
        readonly indexed: true;
    }];
}, {
    readonly type: "event";
    readonly name: "ActionSettled";
    readonly inputs: readonly [{
        readonly name: "actionId";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "challengeId";
        readonly type: "uint256";
        readonly indexed: true;
    }];
}, {
    readonly type: "event";
    readonly name: "ActionDisputed";
    readonly inputs: readonly [{
        readonly name: "actionId";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "challengeId";
        readonly type: "uint256";
        readonly indexed: true;
    }];
}, {
    readonly type: "event";
    readonly name: "ActionAccepted";
    readonly inputs: readonly [{
        readonly name: "actionId";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "challengeId";
        readonly type: "uint256";
        readonly indexed: true;
    }];
}, {
    readonly type: "event";
    readonly name: "ActionVoided";
    readonly inputs: readonly [{
        readonly name: "actionId";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "challengeId";
        readonly type: "uint256";
        readonly indexed: true;
    }];
}, {
    readonly type: "event";
    readonly name: "ActionRejected";
    readonly inputs: readonly [{
        readonly name: "actionId";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "challengeId";
        readonly type: "uint256";
        readonly indexed: true;
    }];
}, {
    readonly type: "function";
    readonly name: "getCurrentSettingId";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "sign";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_settingId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "getSigner";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_signer";
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly name: "lastSettingIdSigned";
        readonly type: "uint256";
    }, {
        readonly name: "mustSign";
        readonly type: "bool";
    }];
}, {
    readonly type: "function";
    readonly name: "getAction";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_actionId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly name: "disputable";
        readonly type: "address";
    }, {
        readonly name: "disputableActionId";
        readonly type: "uint256";
    }, {
        readonly name: "collateralRequirementId";
        readonly type: "uint256";
    }, {
        readonly name: "settingId";
        readonly type: "uint256";
    }, {
        readonly name: "submitter";
        readonly type: "address";
    }, {
        readonly name: "closed";
        readonly type: "bool";
    }, {
        readonly name: "context";
        readonly type: "bytes";
    }, {
        readonly name: "lastChallengeId";
        readonly type: "uint256";
    }, {
        readonly name: "lastChallengeActive";
        readonly type: "bool";
    }];
}, {
    readonly type: "function";
    readonly name: "getChallenge";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_challengeId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly name: "actionId";
        readonly type: "uint256";
    }, {
        readonly name: "challenger";
        readonly type: "address";
    }, {
        readonly name: "endDate";
        readonly type: "uint64";
    }, {
        readonly name: "context";
        readonly type: "bytes";
    }, {
        readonly name: "settlementOffer";
        readonly type: "uint256";
    }, {
        readonly name: "state";
        readonly type: "uint8";
    }, {
        readonly name: "submitterFinishedEvidence";
        readonly type: "bool";
    }, {
        readonly name: "challengerFinishedEvidence";
        readonly type: "bool";
    }, {
        readonly name: "disputeId";
        readonly type: "uint256";
    }, {
        readonly name: "ruling";
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "getChallengeArbitratorFees";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_challengeId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly name: "submitterArbitratorFeesToken";
        readonly type: "address";
    }, {
        readonly name: "submitterArbitratorFeesAmount";
        readonly type: "uint256";
    }, {
        readonly name: "challengerArbitratorFeesToken";
        readonly type: "address";
    }, {
        readonly name: "challengerArbitratorFeesAmount";
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "getCollateralRequirement";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_disputable";
        readonly type: "address";
    }, {
        readonly name: "_collateralRequirementId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly name: "collateralToken";
        readonly type: "address";
    }, {
        readonly name: "challengeDuration";
        readonly type: "uint64";
    }, {
        readonly name: "actionAmount";
        readonly type: "uint256";
    }, {
        readonly name: "challengeAmount";
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "canChallenge";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_actionId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly type: "function";
    readonly name: "canClose";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_actionId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly type: "function";
    readonly name: "canSettle";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_actionId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly type: "function";
    readonly name: "canClaimSettlement";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_actionId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly type: "function";
    readonly name: "canDispute";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_actionId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly type: "function";
    readonly name: "challengeAction";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_actionId";
        readonly type: "uint256";
    }, {
        readonly name: "_settlementOffer";
        readonly type: "uint256";
    }, {
        readonly name: "_finishedEvidence";
        readonly type: "bool";
    }, {
        readonly name: "_context";
        readonly type: "bytes";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "settleAction";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_actionId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "disputeAction";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_actionId";
        readonly type: "uint256";
    }, {
        readonly name: "_submitterFinishedEvidence";
        readonly type: "bool";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "submitEvidence";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_disputeId";
        readonly type: "uint256";
    }, {
        readonly name: "_evidence";
        readonly type: "bytes";
    }, {
        readonly name: "_finished";
        readonly type: "bool";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "closeAction";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_actionId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [];
}];
