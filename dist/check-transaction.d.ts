import { type Address, type Hex } from 'viem';
import { type CaseDrawState, type CourtDrawState } from './web/jury-draw.js';
import { type Intent } from './intents.js';
import { type Deployment, type DeploymentReader } from './deployments.js';
export type PrivateForkBinding = {
    mode: 'private';
    label: 'test-dao-fork';
    chainId: 31337;
    account: Address;
    sourceCheckpoint: {
        blockNumber: bigint | number | string;
        blockHash: string;
    };
    forkCheckpoint: {
        blockNumber: bigint | number | string;
        blockHash: string;
    };
    /** Trusted runtime pin of the Keeper randomness source (BlockhashRNG runtime code hash). Without it no draw step is offered. */
    drawRng?: {
        address: Address;
        codeHash: Hex;
    };
};
export type Simulation = {
    success: boolean;
    gas: bigint;
    effects?: {
        before: bigint;
        after: bigint;
        expected?: bigint;
    };
};
export type CheckReader = DeploymentReader & {
    latestBlock(): Promise<{
        number: bigint;
        hash: Hex;
    }>;
    getCode(address: Address, block: bigint): Promise<Hex | undefined>;
    simulate(tx: {
        from: Address;
        to: Address;
        data: Hex;
        value: bigint;
    }, block: bigint, intent: Intent, funding?: {
        to: Address;
        data: Hex;
        required: bigint;
    }): Promise<Simulation>;
    agreementArbitrator(actionId: bigint, block: bigint): Promise<Address>;
    currentAgreementArbitrator?(block: bigint): Promise<Address>;
    agreementDispute(actionId: bigint, block: bigint): Promise<bigint>;
    keeperSortition(block: bigint): Promise<Address>;
    checkKeeperIncrease?(sender: Address, group: bigint, target: bigint, block: bigint): Promise<void>;
    checkKeeperQueue?(module: Address, iterations: bigint, block: bigint): Promise<void>;
    checkIdentityBindings(block: bigint): Promise<void>;
    /** Pinned IDENTITY_BOND manager, the sender's current permission for it and the application bond. Throws unless the context manager is the verified IdentityRegistry. */
    identityManagerAllowance?(sender: Address, block: bigint): Promise<{
        manager: Address;
        allowance: bigint;
        bond: bigint;
    }>;
    checkAgreementStakeBinding?(block: bigint): Promise<void>;
    casePeriod(coreId: bigint, block: bigint): Promise<number>;
    checkBallotBinding(coreId: bigint, roundId: bigint, block: bigint): Promise<void>;
    /** Same link checks as queryCaseActions: Agreement action -> disputed challenge -> pinned adapter -> exactly this core dispute (round 0). Throws otherwise. */
    checkHoneyCase?(actionId: bigint, coreId: bigint, block: bigint): Promise<void>;
    /** SortitionModule.rng() of the pinned module at a block. */
    sortitionRng?(sortition: Address, block: bigint): Promise<Address>;
    /** BlockhashRNG.consumer() at a block. */
    rngConsumer?(rng: Address, block: bigint): Promise<Address>;
    /** Global draw state, and the case state when coreId is given, all at one block. */
    juryDrawState?(input: {
        sortition: Address;
        rng: Address;
        core: Address;
        coreId?: bigint;
    }, block: bigint): Promise<{
        court: CourtDrawState;
        case?: CaseDrawState;
    }>;
    requiredApproval(intent: Intent, sender: Address, spender: Address, block: bigint): Promise<{
        required: bigint;
        allowance: bigint;
        token?: Address;
    }>;
    proposalSequence?(intent: Intent, sender: Address, block: bigint): Promise<{
        steps: Array<{
            intent: Intent;
            to: Address;
            data: Hex;
            gas: bigint;
        }>;
        collateral: bigint;
        reused?: boolean;
    }>;
};
export type CheckedTransaction = {
    calls?: {
        intent: Intent;
        to: Address;
        data: Hex;
    }[];
    deployment: Deployment['label'];
    from: Address;
    to: Address;
    data: Hex;
    value: '0';
    intent: Intent;
    fundingIntent?: Intent;
    keeperSortition?: Address;
    collateralAtRisk?: string;
    collateralToken?: Address;
    expectedStake?: string;
    contract: string;
    method: string;
    simulation: {
        blockNumber: string;
        blockHash: Hex;
        gas: string;
        status: 'success';
    };
};
/** Build and check a transaction. Throws whenever required evidence is unavailable or mismatched. */
export declare function checkTransaction(input: {
    intent: unknown;
    fundingIntent?: unknown;
    from: Address;
    deployment: Deployment;
    gasCap: bigint;
    reader: CheckReader;
    privateFork?: PrivateForkBinding; /** Server-side opt-in for verified public test-dao court progression checks. Never set from request input. */
    publicCourt?: 'web';
}): Promise<CheckedTransaction>;
