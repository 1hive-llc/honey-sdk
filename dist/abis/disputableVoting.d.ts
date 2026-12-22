export declare const disputableVotingAbi: readonly [{
    readonly type: "event";
    readonly name: "StartVote";
    readonly inputs: readonly [{
        readonly name: "voteId";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "creator";
        readonly type: "address";
        readonly indexed: true;
    }, {
        readonly name: "context";
        readonly type: "bytes";
        readonly indexed: false;
    }, {
        readonly name: "executionScript";
        readonly type: "bytes";
        readonly indexed: false;
    }];
}, {
    readonly type: "event";
    readonly name: "CastVote";
    readonly inputs: readonly [{
        readonly name: "voteId";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "voter";
        readonly type: "address";
        readonly indexed: true;
    }, {
        readonly name: "supports";
        readonly type: "bool";
        readonly indexed: false;
    }, {
        readonly name: "caster";
        readonly type: "address";
        readonly indexed: false;
    }];
}, {
    readonly type: "event";
    readonly name: "ExecuteVote";
    readonly inputs: readonly [{
        readonly name: "voteId";
        readonly type: "uint256";
        readonly indexed: true;
    }];
}, {
    readonly type: "event";
    readonly name: "CancelVote";
    readonly inputs: readonly [{
        readonly name: "voteId";
        readonly type: "uint256";
        readonly indexed: true;
    }];
}, {
    readonly type: "event";
    readonly name: "PauseVote";
    readonly inputs: readonly [{
        readonly name: "voteId";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "challengeId";
        readonly type: "uint256";
        readonly indexed: true;
    }];
}, {
    readonly type: "event";
    readonly name: "ResumeVote";
    readonly inputs: readonly [{
        readonly name: "voteId";
        readonly type: "uint256";
        readonly indexed: true;
    }];
}, {
    readonly type: "event";
    readonly name: "QuietEndingExtendVote";
    readonly inputs: readonly [{
        readonly name: "voteId";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "passing";
        readonly type: "bool";
        readonly indexed: false;
    }];
}, {
    readonly type: "function";
    readonly name: "newVote";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_executionScript";
        readonly type: "bytes";
    }, {
        readonly name: "_context";
        readonly type: "bytes";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "voteOnBehalfOf";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "voteId";
        readonly type: "uint256";
    }, {
        readonly name: "supports";
        readonly type: "bool";
    }, {
        readonly name: "voters";
        readonly type: "address[]";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "canVoteOnBehalfOf";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "voteId";
        readonly type: "uint256";
    }, {
        readonly name: "voters";
        readonly type: "address[]";
    }, {
        readonly name: "representative";
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly type: "function";
    readonly name: "vote";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_voteId";
        readonly type: "uint256";
    }, {
        readonly name: "_supports";
        readonly type: "bool";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "executeVote";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_voteId";
        readonly type: "uint256";
    }, {
        readonly name: "_executionScript";
        readonly type: "bytes";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "getSetting";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_settingId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly name: "voteTime";
        readonly type: "uint64";
    }, {
        readonly name: "supportRequiredPct";
        readonly type: "uint64";
    }, {
        readonly name: "minAcceptQuorumPct";
        readonly type: "uint64";
    }, {
        readonly name: "delegatedVotingPeriod";
        readonly type: "uint64";
    }, {
        readonly name: "quietEndingPeriod";
        readonly type: "uint64";
    }, {
        readonly name: "quietEndingExtension";
        readonly type: "uint64";
    }, {
        readonly name: "executionDelay";
        readonly type: "uint64";
    }];
}, {
    readonly type: "function";
    readonly name: "getVote";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_voteId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly name: "yea";
        readonly type: "uint256";
    }, {
        readonly name: "nay";
        readonly type: "uint256";
    }, {
        readonly name: "totalPower";
        readonly type: "uint256";
    }, {
        readonly name: "startDate";
        readonly type: "uint64";
    }, {
        readonly name: "snapshotBlock";
        readonly type: "uint64";
    }, {
        readonly name: "status";
        readonly type: "uint8";
    }, {
        readonly name: "settingId";
        readonly type: "uint256";
    }, {
        readonly name: "actionId";
        readonly type: "uint256";
    }, {
        readonly name: "pausedAt";
        readonly type: "uint64";
    }, {
        readonly name: "pauseDuration";
        readonly type: "uint64";
    }, {
        readonly name: "quietEndingExtensionDuration";
        readonly type: "uint64";
    }, {
        readonly name: "quietEndingSnapshotSupport";
        readonly type: "uint8";
    }, {
        readonly name: "executionScriptHash";
        readonly type: "bytes32";
    }];
}, {
    readonly type: "function";
    readonly name: "getCastVote";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_voteId";
        readonly type: "uint256";
    }, {
        readonly name: "_voter";
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly name: "state";
        readonly type: "uint8";
    }, {
        readonly name: "caster";
        readonly type: "address";
    }];
}, {
    readonly type: "function";
    readonly name: "canVote";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_voteId";
        readonly type: "uint256";
    }, {
        readonly name: "_voter";
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly type: "function";
    readonly name: "canExecute";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_voteId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly type: "function";
    readonly name: "isVoteOpenForVoting";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_voteId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly type: "function";
    readonly name: "votesLength";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "settingsLength";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "token";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}];
