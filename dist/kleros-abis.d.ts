export declare const coreAbi: readonly [{
    readonly name: "pinakion";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "sortitionModule";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "jurorNft";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "paused";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly name: "arbitrationPaused";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly name: "arbitrationPauseGracePeriodEnd";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "courts";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "uint96";
        readonly name: "parent";
    }, {
        readonly type: "uint256";
        readonly name: "minStake";
    }, {
        readonly type: "uint256";
        readonly name: "alpha";
    }, {
        readonly type: "uint256";
        readonly name: "feeForJuror";
    }, {
        readonly type: "address";
        readonly name: "eligibility";
    }];
}, {
    readonly name: "disputes";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "uint96";
        readonly name: "courtID";
    }, {
        readonly type: "address";
        readonly name: "arbitrated";
    }, {
        readonly type: "uint8";
        readonly name: "period";
    }, {
        readonly type: "bool";
        readonly name: "ruled";
    }, {
        readonly type: "uint256";
        readonly name: "lastPeriodChange";
    }];
}, {
    readonly name: "getNumberOfRounds";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "getRoundInfo";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }, {
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "tuple";
        readonly components: readonly [{
            readonly type: "uint256";
            readonly name: "disputeKitID";
        }, {
            readonly type: "uint256";
            readonly name: "pnkAtStakePerJuror";
        }, {
            readonly type: "uint256";
            readonly name: "totalFeesForJurors";
        }, {
            readonly type: "uint256";
            readonly name: "nbVotes";
        }, {
            readonly type: "uint256";
            readonly name: "repartitions";
        }, {
            readonly type: "uint256";
            readonly name: "pnkPenalties";
        }, {
            readonly type: "address[]";
            readonly name: "drawnJurors";
        }, {
            readonly type: "uint96[]";
            readonly name: "drawnJurorFromCourtIDs";
        }, {
            readonly type: "uint256";
            readonly name: "sumFeeRewardPaid";
        }, {
            readonly type: "uint256";
            readonly name: "sumPnkRewardPaid";
        }, {
            readonly type: "address";
            readonly name: "feeToken";
        }, {
            readonly type: "uint256";
            readonly name: "drawIterations";
        }, {
            readonly type: "uint256";
            readonly name: "courtParamsIndex";
        }, {
            readonly type: "uint256[10]";
            readonly name: "__gap";
        }];
    }];
}, {
    readonly name: "getAdditionalCourtParams";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint96";
    }, {
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "tuple";
        readonly components: readonly [{
            readonly type: "bool";
            readonly name: "hiddenVotes";
        }, {
            readonly type: "uint256";
            readonly name: "jurorsForCourtJump";
        }, {
            readonly type: "uint256[4]";
            readonly name: "timesPerPeriod";
        }];
    }];
}, {
    readonly name: "getTimesPerPeriod";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint96";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256[4]";
    }];
}, {
    readonly name: "disputeKits";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "currentRuling";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
        readonly name: "ruling";
    }, {
        readonly type: "bool";
        readonly name: "tied";
    }, {
        readonly type: "bool";
        readonly name: "overridden";
    }];
}, {
    readonly name: "setStake";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint96";
        readonly name: "courtID";
    }, {
        readonly type: "uint256";
        readonly name: "newStake";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "draw";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "disputeID";
    }, {
        readonly type: "uint256";
        readonly name: "iterations";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "passPeriod";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "disputeID";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "execute";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "disputeID";
    }, {
        readonly type: "uint256";
        readonly name: "round";
    }, {
        readonly type: "uint256";
        readonly name: "iterations";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "executeRuling";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "disputeID";
    }];
    readonly outputs: readonly [];
}];
export declare const sortitionAbi: readonly [{
    readonly name: "core";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "phase";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint8";
    }];
}, {
    readonly name: "rng";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "lastPhaseChange";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "minStakingTime";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "maxDrawingTime";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "disputesWithoutJurors";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "delayedStakeReadIndex";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "delayedStakeWriteIndex";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "delayedStakes";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "address";
        readonly name: "account";
    }, {
        readonly type: "uint96";
        readonly name: "courtID";
    }, {
        readonly type: "uint256";
        readonly name: "stake";
    }];
}, {
    readonly name: "getJurorBalance";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
    }, {
        readonly type: "uint96";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
        readonly name: "total";
    }, {
        readonly type: "uint256";
        readonly name: "locked";
    }, {
        readonly type: "uint256";
        readonly name: "stakedInCourt";
    }, {
        readonly type: "uint256";
        readonly name: "nbCourts";
    }];
}, {
    readonly name: "stakeWeightStrategy";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "stakeIdentityOfWallet";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "totalStaked";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "maxTotalStaked";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "maxStakePerJuror";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "getJurorLeftoverPNK";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "passPhase";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [];
    readonly outputs: readonly [];
}, {
    readonly name: "executeDelayedStakes";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "iterations";
    }];
    readonly outputs: readonly [];
}, {
    readonly name: "withdrawLeftoverPNK";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "address";
        readonly name: "account";
    }];
    readonly outputs: readonly [];
}];
export declare const strategyAbi: readonly [{
    readonly name: "usesIdentityWeight";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint96";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly name: "identityOf";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
    }];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}];
export declare const eligibilityAbi: readonly [{
    readonly name: "isEligible";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "address";
    }, {
        readonly type: "uint96";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}];
export declare const classicAbi: readonly [{
    readonly name: "core";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "coreDisputeIDToActive";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
        readonly name: "dispute";
    }, {
        readonly type: "bool";
        readonly name: "currentRound";
    }];
}, {
    readonly name: "getVoteInfo";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }, {
        readonly type: "uint256";
    }, {
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "address";
        readonly name: "account";
    }, {
        readonly type: "bytes32";
        readonly name: "commit";
    }, {
        readonly type: "uint256";
        readonly name: "choice";
    }, {
        readonly type: "bool";
        readonly name: "voted";
    }];
}, {
    readonly name: "areVotesAllCast";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly name: "isAppealFunded";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly name: "getCoherentCount";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }, {
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "castVote";
    readonly type: "function";
    readonly stateMutability: "nonpayable";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "coreDisputeID";
    }, {
        readonly type: "uint256[]";
        readonly name: "voteIDs";
    }, {
        readonly type: "uint256";
        readonly name: "choice";
    }, {
        readonly type: "uint256";
        readonly name: "salt";
    }, {
        readonly type: "string";
        readonly name: "justification";
    }];
    readonly outputs: readonly [];
}];
export declare const adapterAbi: readonly [{
    readonly name: "core";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "honey";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "agreement";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "agreementDisputeByCore";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "AUTO_RESOLVE_GAS_RESERVE";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "getDisputeFees";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
        readonly name: "recipient";
    }, {
        readonly type: "address";
        readonly name: "token";
    }, {
        readonly type: "uint256";
        readonly name: "amount";
    }];
}, {
    readonly name: "disputes";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [{
        readonly type: "uint256";
    }];
    readonly outputs: readonly [{
        readonly type: "uint256";
        readonly name: "coreId";
    }, {
        readonly type: "uint256";
        readonly name: "agreementRuling";
    }, {
        readonly type: "bool";
        readonly name: "exists";
    }, {
        readonly type: "bool";
        readonly name: "finalised";
    }];
}];
export declare const adapterEventsAbi: readonly [{
    readonly name: "RulingReceived";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "disputeId";
        readonly indexed: true;
    }, {
        readonly type: "uint256";
        readonly name: "coreId";
        readonly indexed: true;
    }, {
        readonly type: "uint256";
        readonly name: "klerosRuling";
    }, {
        readonly type: "uint256";
        readonly name: "agreementRuling";
    }];
}, {
    readonly name: "AgreementAutoResolved";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "disputeId";
        readonly indexed: true;
    }, {
        readonly type: "uint256";
        readonly name: "coreId";
        readonly indexed: true;
    }];
}, {
    readonly name: "AgreementAutoResolveFailed";
    readonly type: "event";
    readonly inputs: readonly [{
        readonly type: "uint256";
        readonly name: "disputeId";
        readonly indexed: true;
    }, {
        readonly type: "uint256";
        readonly name: "coreId";
        readonly indexed: true;
    }, {
        readonly type: "bytes";
        readonly name: "reason";
    }];
}];
export declare const courtParamsEnd: string;
type CourtParams = {
    hiddenVotes: boolean;
    timesPerPeriod: readonly bigint[];
};
/**
 * Whether new cases in the Keeper group use hidden (commit and reveal) rulings.
 * The core has no getter for the newest setting, so the settings are read in order until one
 * is missing and the last one is cross-checked against the core's own "current periods" getter.
 * Anything that cannot be confirmed is null, and callers treat null as "do not allow staking".
 */
export declare function readHiddenVotes(params: (index: bigint) => Promise<CourtParams>, currentTimes: () => Promise<readonly bigint[]>): Promise<boolean | null>;
/** BlockhashRNG read surface (vendored rng/BlockhashRNG.sol). Only views: members never request or receive randomness. */
export declare const blockhashRngAbi: readonly [{
    readonly name: "consumer";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "address";
    }];
}, {
    readonly name: "lookaheadTime";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}, {
    readonly name: "isRandomnessReady";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "bool";
    }];
}, {
    readonly name: "getRandomnessReadyTimestamp";
    readonly type: "function";
    readonly stateMutability: "view";
    readonly inputs: readonly [];
    readonly outputs: readonly [{
        readonly type: "uint256";
    }];
}];
export {};
