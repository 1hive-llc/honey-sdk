import { type Address, type PublicClient } from 'viem';
import { type Deployment } from '../deployments.js';
import type { AgreementAutoResolveOutcome } from '../check-receipt.js';
export type DeploymentBinding = {
    client: PublicClient;
    deployment: Deployment;
    /** Server-supplied private governance binding; absent means off. */
    privateFork?: import('../check-transaction.js').PrivateForkBinding;
    /** Server-side opt-in for verified public test-dao court progression checks. Never set from request input. */
    publicCourt?: 'web';
};
export type ProposalCreationInput = {
    from: Address;
    title: string;
    link: string;
    amount: string;
    stable: boolean;
    beneficiary: Address;
};
export declare function webIntentNeedsLegacy(intent: unknown, fundingIntent?: unknown): boolean;
export declare function verifyCurrentForkBinding({ client, deployment }: DeploymentBinding): Promise<void>;
export declare function checkWebIntent({ client, deployment, privateFork, publicCourt }: DeploymentBinding, sender: Address, intent: unknown, fundingIntent?: unknown): Promise<import("../check-transaction.js").CheckedTransaction>;
export declare function proposalConfig({ client, deployment }: DeploymentBinding): Promise<{
    creationStatus: string;
    pool: {
        balance: string;
        maximum: string;
        symbol: string;
        decimals: number;
        ratio: string;
        base: string;
    } | null;
    stableAvailable: boolean;
    token: {
        symbol: string;
        decimals: number;
    };
    block: string;
}>;
export declare function proposalCreationPreview({ client, deployment, privateFork }: DeploymentBinding, input: ProposalCreationInput): Promise<({
    tx: {
        chainId: number;
        from: `0x${string}`;
        to: `0x${string}`;
        data: `0x${string}`;
        value: string;
    };
    step: string;
    nextIntent: import("../intents.js").Intent;
    collateralRaw: string;
    reusedDeposit: boolean;
    sequence: {
        to: `0x${string}`;
        amount?: string;
        kind: "decision.vote" | "decision.voteRepresentative" | "decision.execute" | "decision.newVote" | "conviction.stake" | "conviction.withdraw" | "conviction.stakeAll" | "conviction.withdrawAll" | "conviction.execute" | "conviction.cancel" | "conviction.addSignalingProposal" | "conviction.addProposal" | "agreement.retrieve" | "agreement.approveAndStake" | "agreement.stakeCollateral" | "agreement.allowCollateralManager" | "agreement.increaseCollateralAllowance" | "agreement.sign" | "agreement.challenge" | "agreement.dispute" | "agreement.settle" | "agreement.close" | "agreement.evidence" | "token.approve" | "keeper.stake" | "identity.deposit" | "identity.depositAndApply" | "token.swapApproval" | "token.legacyApproval" | "identity.fundFee" | "identity.approveManager" | "identity.approveAndApply" | "identity.apply" | "identity.finalize" | "identity.defaultApplication" | "identity.defaultMember" | "identity.resolveApplication" | "identity.resolveMember" | "identity.challengeApplication" | "identity.defendApplication" | "identity.defendMember" | "identity.challengeMember" | "case.openAppeal" | "case.closeAppeal" | "case.deliverRuling" | "case.settleRewards" | "court.passPhase" | "case.draw" | "case.startVoting" | "agreement.resolve" | "keeper.collect" | "keeper.applyQueued" | "legacyKeeper.activate" | "legacyKeeper.deactivate" | "legacyKeeper.unstake" | "legacyKeeper.advanceClock" | "legacyKeeper.stake" | "legacyKeeper.commit" | "legacyKeeper.reveal" | "legacyKeeper.appeal" | "legacyKeeper.confirmAppeal" | "legacyKeeper.claimReward" | "keeper.ballot" | "swap.exactInput" | "swap.exactOutput";
    }[];
} & {
    deployment: import("../deployments.js").DeploymentLabel;
    simulation: string;
    tx: {
        deployment: import("../deployments.js").DeploymentLabel;
        contract: string;
        method: string;
        simulation: {
            blockNumber: string;
            blockHash: import("viem").Hex;
            gas: string;
            status: "success";
        };
        display: {
            deadline?: string;
            action: string;
            amounts: {
                label: string;
                value: string;
            }[];
        };
        fundingIntent?: import("../intents.js").Intent;
        intent: import("../intents.js").Intent;
        calls?: {
            intent: import("../intents.js").Intent;
            to: Address;
            data: import("viem").Hex;
        }[];
        chainId: number;
        from: Address;
        to: Address;
        data: `0x${string}`;
        value: string;
    };
}) | {
    step: string;
    message: string;
}>;
export type PreviewDetails = {
    tx: {
        chainId: number;
        from: Address;
        to: Address;
        data: `0x${string}`;
        value: string;
    };
    challengerCollateralRaw?: string;
    arbitratorFeeRaw?: string;
    submitterFeeRaw?: string;
    applicationBond?: string;
    challengeBond?: string;
    responseBond?: string;
    deadline?: string;
    application?: {
        challengeDeadline?: string;
    };
    memberChallenge?: {
        responseDeadline?: string;
    };
};
export declare function checkWebPreview<T extends PreviewDetails>({ client, deployment, privateFork, publicCourt }: DeploymentBinding, sender: Address, intent: unknown, data: T, fundingIntent?: unknown): Promise<T & {
    deployment: import("../deployments.js").DeploymentLabel;
    simulation: string;
    tx: {
        deployment: import("../deployments.js").DeploymentLabel;
        contract: string;
        method: string;
        simulation: {
            blockNumber: string;
            blockHash: import("viem").Hex;
            gas: string;
            status: "success";
        };
        display: {
            deadline?: string;
            action: string;
            amounts: {
                label: string;
                value: string;
            }[];
        };
        fundingIntent?: import("../intents.js").Intent;
        intent: import("../intents.js").Intent;
        calls?: {
            intent: import("../intents.js").Intent;
            to: Address;
            data: import("viem").Hex;
        }[];
        chainId: number;
        from: Address;
        to: Address;
        data: `0x${string}`;
        value: string;
    };
}>;
type WalletCallFrame = {
    type?: string;
    from?: string;
    to?: string;
    input?: string;
    value?: string;
    error?: string;
    calls?: WalletCallFrame[];
};
export declare function executedWalletCall(frame: WalletCallFrame, sender: Address, target: Address, data: string): boolean;
export type ReceiptDivergenceDetail = {
    scope: 'period' | 'phase';
    expected: number;
    observed: number;
    coreId?: string;
};
export type WebReceiptResult = {
    status: 'success';
    blockNumber: string;
    hash: `0x${string}`;
    proposalId?: string;
    agreementAutoResolve?: Exclude<AgreementAutoResolveOutcome, null>;
} | {
    status: 'divergent';
    blockNumber: string;
    hash: `0x${string}`;
    divergence: ReceiptDivergenceDetail;
};
/** Verify the mined transaction and its events against a freshly reconstructed intent. */
export declare function checkWebReceipt({ client, deployment }: DeploymentBinding, sender: Address, intent: unknown, hash: `0x${string}`, fundingIntent?: unknown, walletBatch?: boolean): Promise<WebReceiptResult>;
export {};
