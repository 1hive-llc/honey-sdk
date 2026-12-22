export declare const convictionVotingAbi: readonly [{
    readonly type: "function";
    readonly name: "vault";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly type: "function";
    readonly name: "requestToken";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly type: "function";
    readonly name: "stakeToken";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly type: "function";
    readonly name: "decay";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "weight";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "maxRatio";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "D";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "totalStaked";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "minThresholdStakePercentage";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "ONE_HUNDRED_PERCENT";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "getTotalVoterStake";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "getVoterStakedProposals";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256[]";
    }];
}, {
    readonly type: "function";
    readonly name: "getInitializationBlock";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "getProposalVoterStake";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }, {
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "ABSTAIN_PROPOSAL_ID";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly type: "event";
    readonly name: "ProposalAdded";
    readonly inputs: readonly [{
        readonly name: "entity";
        readonly type: "address";
        readonly indexed: true;
    }, {
        readonly name: "id";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "actionId";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "title";
        readonly type: "string";
        readonly indexed: false;
    }, {
        readonly name: "link";
        readonly type: "bytes";
        readonly indexed: false;
    }, {
        readonly name: "amount";
        readonly type: "uint256";
        readonly indexed: false;
    }, {
        readonly name: "stable";
        readonly type: "bool";
        readonly indexed: false;
    }, {
        readonly name: "beneficiary";
        readonly type: "address";
        readonly indexed: false;
    }];
}, {
    readonly type: "event";
    readonly name: "StakeAdded";
    readonly inputs: readonly [{
        readonly name: "entity";
        readonly type: "address";
        readonly indexed: true;
    }, {
        readonly name: "id";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "amount";
        readonly type: "uint256";
        readonly indexed: false;
    }, {
        readonly name: "tokensStaked";
        readonly type: "uint256";
        readonly indexed: false;
    }, {
        readonly name: "totalTokensStaked";
        readonly type: "uint256";
        readonly indexed: false;
    }, {
        readonly name: "conviction";
        readonly type: "uint256";
        readonly indexed: false;
    }];
}, {
    readonly type: "event";
    readonly name: "StakeWithdrawn";
    readonly inputs: readonly [{
        readonly name: "entity";
        readonly type: "address";
        readonly indexed: false;
    }, {
        readonly name: "id";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "amount";
        readonly type: "uint256";
        readonly indexed: false;
    }, {
        readonly name: "tokensStaked";
        readonly type: "uint256";
        readonly indexed: false;
    }, {
        readonly name: "totalTokensStaked";
        readonly type: "uint256";
        readonly indexed: false;
    }, {
        readonly name: "conviction";
        readonly type: "uint256";
        readonly indexed: false;
    }];
}, {
    readonly type: "event";
    readonly name: "ProposalExecuted";
    readonly inputs: readonly [{
        readonly name: "id";
        readonly type: "uint256";
        readonly indexed: true;
    }, {
        readonly name: "conviction";
        readonly type: "uint256";
        readonly indexed: false;
    }];
}, {
    readonly type: "event";
    readonly name: "ProposalCancelled";
    readonly inputs: readonly [{
        readonly name: "proposalId";
        readonly type: "uint256";
        readonly indexed: true;
    }];
}, {
    readonly type: "function";
    readonly name: "getProposal";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly name: "_proposalId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly name: "requestedAmount";
        readonly type: "uint256";
    }, {
        readonly name: "stableRequestAmount";
        readonly type: "bool";
    }, {
        readonly name: "beneficiary";
        readonly type: "address";
    }, {
        readonly name: "stakedTokens";
        readonly type: "uint256";
    }, {
        readonly name: "convictionLast";
        readonly type: "uint256";
    }, {
        readonly name: "blockLast";
        readonly type: "uint64";
    }, {
        readonly name: "agreementActionId";
        readonly type: "uint256";
    }, {
        readonly name: "proposalStatus";
        readonly type: "uint8";
    }, {
        readonly name: "submitter";
        readonly type: "address";
    }, {
        readonly name: "threshold";
        readonly type: "uint256";
    }];
}, {
    readonly type: "function";
    readonly name: "addSignalingProposal";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_title";
        readonly type: "string";
    }, {
        readonly name: "_link";
        readonly type: "bytes";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "addProposal";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_title";
        readonly type: "string";
    }, {
        readonly name: "_link";
        readonly type: "bytes";
    }, {
        readonly name: "_requestedAmount";
        readonly type: "uint256";
    }, {
        readonly name: "_stableRequestAmount";
        readonly type: "bool";
    }, {
        readonly name: "_beneficiary";
        readonly type: "address";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "stakeToProposal";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_proposalId";
        readonly type: "uint256";
    }, {
        readonly name: "_amount";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "stakeAllToProposal";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_proposalId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "withdrawFromProposal";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_proposalId";
        readonly type: "uint256";
    }, {
        readonly name: "_amount";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "withdrawAllFromProposal";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_proposalId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "executeProposal";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_proposalId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [];
}, {
    readonly type: "function";
    readonly name: "cancelProposal";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly name: "_proposalId";
        readonly type: "uint256";
    }];
    readonly outputs: readonly [];
}];
