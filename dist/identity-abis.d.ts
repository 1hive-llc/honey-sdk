export declare const identityRegistryAbi: readonly [{
    readonly name: "stakeRegistry";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "isVerified";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly name: "arbitrator";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "applyForVerification";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "bytes32";
        readonly name: "evidenceHash";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "depositAndApply";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "bytes32";
        readonly name: "evidenceHash";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "receiveApproval";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "from";
    }, {
        readonly type: "uint256";
        readonly name: "amount";
    }, {
        readonly type: "address";
        readonly name: "token";
    }, {
        readonly type: "bytes";
        readonly name: "data";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "finalizeApplication";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "applicationId";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "challengeApplication";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "applicationId";
    }, {
        readonly type: "bytes32";
        readonly name: "evidenceHash";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "defendApplication";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "applicationId";
    }, {
        readonly type: "bytes32";
        readonly name: "evidenceHash";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "challengeMember";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "member";
    }, {
        readonly type: "bytes32";
        readonly name: "evidenceHash";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "defendMember";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "challengeId";
    }, {
        readonly type: "bytes32";
        readonly name: "evidenceHash";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "claimApplicationDefault";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "applicationId";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "claimMemberChallengeDefault";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "challengeId";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "resolveApplication";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "applicationId";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "resolveMemberChallenge";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "challengeId";
    }];
    readonly outputs: readonly [];
}];
export declare const identityStakeAbi: readonly [{
    readonly name: "deposit";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "amount";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "depositAndAllocate";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "account";
    }, {
        readonly type: "bytes32";
        readonly name: "context";
    }, {
        readonly type: "bytes32";
        readonly name: "lockId";
    }, {
        readonly type: "uint256";
        readonly name: "amount";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "withdrawableBalanceOf";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "stakeToken";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}];
export declare const identityApproveAndCallAbi: readonly [{
    readonly name: "approveAndCall";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "spender";
    }, {
        readonly type: "uint256";
        readonly name: "amount";
    }, {
        readonly type: "bytes";
        readonly name: "extraData";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}];
export declare const identityRegistryErrorsAbi: readonly [{
    readonly name: "InvalidToken";
    readonly type: "error";
    readonly inputs: readonly [];
}, {
    readonly name: "InvalidAmount";
    readonly type: "error";
    readonly inputs: readonly [];
}, {
    readonly name: "InvalidEvidenceData";
    readonly type: "error";
    readonly inputs: readonly [];
}, {
    readonly name: "TransferFailed";
    readonly type: "error";
    readonly inputs: readonly [];
}, {
    readonly name: "ReentrancyGuardReentrantCall";
    readonly type: "error";
    readonly inputs: readonly [];
}, {
    readonly name: "SafeERC20CallFailed";
    readonly type: "error";
    readonly inputs: readonly [];
}, {
    readonly name: "SafeERC20OperationFailed";
    readonly type: "error";
    readonly inputs: readonly [];
}];
export declare const identityArbitratorAbi: readonly [{
    readonly name: "feeToken";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "arbitrationCost";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}];
export declare const identityStatusAbi: readonly [{
    readonly name: "latestApplicationOf";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "applications";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "address";
        readonly name: "account";
    }, {
        readonly type: "address";
        readonly name: "applicant";
    }, {
        readonly type: "bytes32";
        readonly name: "evidenceHash";
    }, {
        readonly type: "uint64";
        readonly name: "submittedAt";
    }, {
        readonly type: "uint64";
        readonly name: "challengeDeadline";
    }, {
        readonly type: "uint8";
        readonly name: "status";
    }, {
        readonly type: "address";
        readonly name: "challenger";
    }, {
        readonly type: "address";
        readonly name: "defender";
    }, {
        readonly type: "uint64";
        readonly name: "responseDeadline";
    }, {
        readonly type: "bytes32";
        readonly name: "challengeEvidenceHash";
    }, {
        readonly type: "bytes32";
        readonly name: "responseEvidenceHash";
    }, {
        readonly type: "uint256";
        readonly name: "disputeId";
    }];
}, {
    readonly name: "isVerified";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly name: "statusOf";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "uint8";
    }];
}];
export declare const IDENTITY_BOND: `0x${string}`;
export declare const identityManagerAbi: readonly [{
    readonly name: "approveManager";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "bytes32";
        readonly name: "context";
    }, {
        readonly type: "address";
        readonly name: "manager";
    }, {
        readonly type: "uint256";
        readonly name: "amount";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "managerAllowance";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "account";
    }, {
        readonly type: "bytes32";
        readonly name: "context";
    }, {
        readonly type: "address";
        readonly name: "manager";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "contextManager";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "bytes32";
        readonly name: "context";
    }];
    readonly outputs: readonly [{
        readonly type: "address";
        readonly name: "manager";
    }];
}, {
    readonly name: "applicationBond";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "ManagerApproved";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "account";
        readonly indexed: true;
    }, {
        readonly type: "bytes32";
        readonly name: "context";
        readonly indexed: true;
    }, {
        readonly type: "address";
        readonly name: "manager";
        readonly indexed: true;
    }, {
        readonly type: "uint256";
        readonly name: "amount";
    }];
}];
