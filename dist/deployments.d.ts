import { type Address, type Hex, type PublicClient } from 'viem';
export declare const LOCAL_FORK_SOURCE: {
    readonly blockNumber: 49449952n;
    readonly blockHash: Hex;
};
export declare const REVIEWED_FORK_SOURCES: readonly [{
    readonly blockNumber: 49449952n;
    readonly blockHash: Hex;
}, {
    readonly blockNumber: 49504316n;
    readonly blockHash: Hex;
}];
export type DeploymentLabel = 'production' | 'test-dao' | 'local-fork' | 'test-dao-fork';
export type ProxyPin = {
    kernel: Address;
    appId: Hex;
    implementation: Address;
};
export type ContractPin = {
    address: Address;
    proxy?: ProxyPin;
    uupsImplementation?: Address;
};
export type Deployment = {
    label: DeploymentLabel;
    chainId: number;
    contracts: Readonly<Record<string, ContractPin>>;
    tokens?: Readonly<Record<string, Address>>;
    agreementArbitrators: readonly Address[];
    collateralSpender?: Address;
    agreementStakingFactory?: Address;
    checkpoint?: {
        blockNumber: bigint;
        blockHash: Hex;
    };
    sourceCheckpoint?: {
        blockNumber: bigint;
        blockHash: Hex;
    };
};
export declare const incompleteDeployments: {
    readonly production: {
        readonly label: "production";
        readonly chainId: 100;
        readonly contracts: {};
        readonly agreementArbitrators: readonly [];
    };
    readonly 'test-dao': {
        readonly label: "test-dao";
        readonly chainId: 100;
        readonly contracts: {};
        readonly agreementArbitrators: readonly [];
    };
};
export declare function assertReviewedForkSource(source: {
    blockNumber: bigint;
    blockHash: Hex;
}): void;
/** Validates deployment data supplied by the operator; this does not establish its provenance. */
export declare function validateDeployment(deployment: Deployment): void;
export type DeploymentReader = {
    getChainId(): Promise<number>;
    getBlockHash(blockNumber: bigint): Promise<Hex | null>;
    getProxyKernel(proxy: Address, blockNumber: bigint): Promise<Address>;
    getProxyAppId(proxy: Address, blockNumber: bigint): Promise<Hex>;
    getApp(kernel: Address, appId: Hex, blockNumber: bigint): Promise<Address>;
    getUupsImplementation(proxy: Address, blockNumber: bigint): Promise<Address>;
    getLegacyModule?(kind: 'voting' | 'disputeManager', blockNumber: bigint): Promise<Address>;
};
/** Verifies the checkpoint and the target's proxy pin at the same block as the transaction check. */
export declare function verifyDeployment(deployment: Deployment, target: Address, blockNumber: bigint, reader: DeploymentReader): Promise<string>;
/** Adapt a viem client connected to the same RPC used for simulation. */
export declare function deploymentReader(client: PublicClient): DeploymentReader;
/** Pins the legacy app bases used by the seeded local runtime at its source checkpoint. */
export declare function localForkDeployment(input: {
    contracts: {
        Kernel: Address;
        DecisionVoting: Address;
        ConvictionVoting: Address;
        Agreement: Address;
        DemoHoney: Address;
        DisputeKit: Address;
        KlerosCore: Address;
        KlerosAgreementAdapter: Address;
        OptimisticIdentityRegistry: Address;
    };
    checkpoint: {
        blockNumber: bigint;
        blockHash: Hex;
    };
    sourceCheckpoint: {
        blockNumber: bigint;
        blockHash: Hex;
    };
    uups: {
        KeeperCore: Address;
        DisputeKit: Address;
    };
    identity: {
        stakeRegistry: Address;
        arbitrator: Address;
    };
    legacyModules?: {
        voting: Address;
        disputeManager: Address;
    };
    agreementStaking?: Address;
}): Deployment;
/** Resolve local proxy pins only at the validated seed checkpoint on the same RPC. */
export declare function bindLocalForkDeployment(input: {
    contracts: {
        Kernel: Address;
        DecisionVoting: Address;
        ConvictionVoting: Address;
        Agreement: Address;
        DemoHoney: Address;
        DisputeKit: Address;
        KlerosCore: Address;
        KlerosAgreementAdapter: Address;
        OptimisticIdentityRegistry: Address;
    };
    checkpoint: {
        blockNumber: bigint;
        blockHash: Hex;
    };
    sourceCheckpoint: {
        blockNumber: bigint;
        blockHash: Hex;
    };
    includeLegacy?: boolean;
}, client: PublicClient): Promise<Deployment>;
