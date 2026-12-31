import { type Address, type Hex, type PublicClient } from 'viem';
import { z } from 'zod';
import { type Deployment, type DeploymentReader } from './deployments.js';
declare const schema: z.ZodObject<{
    schemaVersion: z.ZodLiteral<1>;
    kind: z.ZodLiteral<"test-dao">;
    chainId: z.ZodLiteral<100>;
    sourceBlock: z.ZodObject<{
        blockNumber: z.ZodNumber;
        blockHash: z.ZodString;
    }, z.core.$strict>;
    contracts: z.ZodRecord<z.ZodString, z.ZodObject<{
        address: z.ZodString;
        proxy: z.ZodOptional<z.ZodObject<{
            kernel: z.ZodString;
            appId: z.ZodString;
            implementation: z.ZodString;
        }, z.core.$strict>>;
        uupsImplementation: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
    tokens: z.ZodRecord<z.ZodString, z.ZodString>;
    collateralSpender: z.ZodString;
    agreementAdapter: z.ZodString;
    agreementArbitrators: z.ZodArray<z.ZodString>;
    agreementStakingFactory: z.ZodOptional<z.ZodString>;
    court: z.ZodObject<{
        keeperCourtId: z.ZodNumber;
        adapterFromBlock: z.ZodNumber;
    }, z.core.$strict>;
    discovery: z.ZodOptional<z.ZodObject<{
        convictionProposalIds: z.ZodArray<z.ZodNumber>;
        decisionVoteIds: z.ZodArray<z.ZodNumber>;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type TestDaoManifest = z.infer<typeof schema>;
export declare function parseTestDaoManifest(value: unknown): TestDaoManifest;
export declare function testDaoDeployment(m: TestDaoManifest): Deployment;
export type TestDaoReader = DeploymentReader & {
    code(address: Address, block: bigint): Promise<Hex | undefined>;
    currentAgreementArbitrator(address: Address, block: bigint): Promise<Address>;
    stakingFactory?(agreement: Address, block: bigint): Promise<Address>;
    stakingInstance?(factory: Address, token: Address, block: bigint): Promise<Address>;
};
export declare function verifyTestDaoManifest(m: TestDaoManifest, reader: TestDaoReader, observedBlock?: bigint): Promise<Deployment>;
declare const forkPinSchema: z.ZodObject<{
    blockNumber: z.ZodNumber;
    blockHash: z.ZodString;
}, z.core.$strict>;
export type TestDaoForkPin = z.infer<typeof forkPinSchema>;
export declare function parseTestDaoForkPin(value: unknown): TestDaoForkPin;
/** Read-only view of an unchanged chain-100 test-dao manifest served by a loopback chain-31337 fork at an operator pin. */
export declare function testDaoForkDeployment(m: TestDaoManifest, pin: TestDaoForkPin): Deployment;
/** Hash checks prove the node serves the manifest source block and the fork pin; they are not a trust decision about the manifest or the node. */
export declare function verifyTestDaoFork(m: TestDaoManifest, pin: TestDaoForkPin, reader: TestDaoReader, observedBlock?: bigint): Promise<Deployment>;
export declare function testDaoReader(input: string | PublicClient): TestDaoReader;
export {};
