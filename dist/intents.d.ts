import { type Address, type Hex } from 'viem';
type UInt = string;
export type Intent = {
    kind: 'decision.vote';
    voteId: UInt;
    supports: boolean;
} | {
    kind: 'decision.voteRepresentative';
    voteId: UInt;
    supports: boolean;
    principal: Address;
} | {
    kind: 'decision.execute';
    voteId: UInt;
    executionScript: Hex;
} | {
    kind: 'decision.newVote';
    executionScript: Hex;
    context: Hex;
} | {
    kind: 'conviction.stake' | 'conviction.withdraw';
    proposalId: UInt;
    amount: UInt;
} | {
    kind: 'conviction.stakeAll' | 'conviction.withdrawAll' | 'conviction.execute' | 'conviction.cancel';
    proposalId: UInt;
} | {
    kind: 'conviction.addSignalingProposal';
    title: string;
    link: Hex;
} | {
    kind: 'conviction.addProposal';
    title: string;
    link: Hex;
    amount: UInt;
    stable: boolean;
    beneficiary: Address;
} | {
    kind: 'agreement.retrieve';
    amount: UInt;
} | {
    kind: 'agreement.approveAndStake' | 'agreement.stakeCollateral' | 'agreement.allowCollateralManager' | 'agreement.increaseCollateralAllowance';
    amount: UInt;
} | {
    kind: 'agreement.sign';
    settingId: UInt;
} | {
    kind: 'agreement.challenge';
    actionId: UInt;
    offer: UInt;
    finished: boolean;
    context: Hex;
} | {
    kind: 'agreement.dispute';
    actionId: UInt;
    finished: boolean;
} | {
    kind: 'agreement.settle' | 'agreement.close';
    actionId: UInt;
} | {
    kind: 'agreement.evidence';
    actionId: UInt;
    disputeId: UInt;
    evidence: Hex;
    finished: boolean;
} | {
    kind: 'token.approve';
    amount: UInt;
    funding: 'conviction.stake' | 'keeper.stake' | 'agreement.collateral' | 'agreement.staking' | 'identity.deposit' | 'identity.depositAndApply';
} | {
    kind: 'token.swapApproval';
    token: Address;
    amount: UInt;
} | {
    kind: 'token.legacyApproval';
    token: Address;
    amount: UInt;
} | {
    kind: 'identity.fundFee' | 'identity.deposit' | 'identity.approveManager';
    amount: UInt;
} | {
    kind: 'identity.approveAndApply';
    amount: UInt;
    evidenceHash: Hex;
} | {
    kind: 'identity.depositAndApply';
    evidenceHash: Hex;
} | {
    kind: 'identity.apply';
    evidenceHash: Hex;
} | {
    kind: 'identity.finalize' | 'identity.defaultApplication' | 'identity.defaultMember' | 'identity.resolveApplication' | 'identity.resolveMember';
    id: UInt;
} | {
    kind: 'identity.challengeApplication' | 'identity.defendApplication' | 'identity.defendMember';
    id: UInt;
    evidenceHash: Hex;
} | {
    kind: 'identity.challengeMember';
    member: Address;
    evidenceHash: Hex;
} | {
    kind: 'case.openAppeal' | 'case.closeAppeal' | 'case.deliverRuling';
    coreId: UInt;
} | {
    kind: 'case.settleRewards';
    coreId: UInt;
    round: UInt;
    iterations: UInt;
} | {
    kind: 'court.passPhase';
    phase: UInt;
} | {
    kind: 'case.draw';
    actionId: UInt;
    coreId: UInt;
    iterations: UInt;
} | {
    kind: 'case.startVoting';
    actionId: UInt;
    coreId: UInt;
} | {
    kind: 'agreement.resolve';
    actionId: UInt;
    disputeId: UInt;
} | {
    kind: 'keeper.stake';
    courtId: UInt;
    target: UInt;
} | {
    kind: 'keeper.collect';
    account: Address;
    amount: UInt;
} | {
    kind: 'keeper.applyQueued';
    iterations: UInt;
} | {
    kind: 'legacyKeeper.activate' | 'legacyKeeper.deactivate' | 'legacyKeeper.unstake';
    amount: UInt;
} | {
    kind: 'legacyKeeper.advanceClock';
    maxTransitions: UInt;
} | {
    kind: 'legacyKeeper.stake';
    keeper: Address;
    amount: UInt;
    data: Hex;
} | {
    kind: 'legacyKeeper.commit';
    voteId: UInt;
    commitment: Hex;
} | {
    kind: 'legacyKeeper.reveal';
    voteId: UInt;
    keeper: Address;
    outcome: UInt;
    salt: Hex;
} | {
    kind: 'legacyKeeper.appeal' | 'legacyKeeper.confirmAppeal';
    disputeId: UInt;
    roundId: UInt;
    ruling: UInt;
} | {
    kind: 'legacyKeeper.claimReward';
    disputeId: UInt;
    roundId: UInt;
    keeper: Address;
} | {
    kind: 'keeper.ballot';
    disputeId: UInt;
    roundId: UInt;
    voteIds: UInt[];
    choice: UInt;
    salt: UInt;
    justification: string;
} | {
    kind: 'swap.exactInput' | 'swap.exactOutput';
    amount: UInt;
    limit: UInt;
    path: Address[];
    recipient: Address;
    deadline: UInt;
};
export declare const intentRefusal = "Unknown or invalid intent. Expected an object with a supported kind and its exact fields; for example {\"kind\":\"decision.vote\",\"voteId\":\"1\",\"supports\":true}.";
export type ApprovalSpenders = {
    collateral?: Address | undefined;
    agreementStake?: Address | undefined;
    conviction?: Address | undefined;
    keeper?: Address | undefined;
    identityStake?: Address | undefined;
    identityManager?: Address | undefined;
    identityArbitrator?: Address | undefined;
    swapRouter?: Address | undefined;
    legacySpender?: Address | undefined;
};
/** Validate an untrusted intent without performing any RPC or accepting raw calldata. */
export declare function validateIntent(value: unknown): asserts value is Intent;
export declare function buildIntent(value: unknown, spenders: ApprovalSpenders): {
    intent: Intent;
    contract: string;
    method: string;
    data: Hex;
};
export {};
