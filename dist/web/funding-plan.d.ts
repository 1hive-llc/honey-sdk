import { type Address, type Hex, type PublicClient } from 'viem';
import { type Deployment } from '../deployments.js';
import { type Intent } from '../intents.js';
/** Reconstruct each permitted prerequisite from the funded action, then check the
 * action in the simulated state left by its predecessors at one observed block. */
export declare function checkFundingPlan(client: PublicClient, deployment: Deployment, from: Address, intent: unknown, fundingIntent: unknown, application: unknown): Promise<{
    calls: {
        intent: Intent;
        to: Address;
        data: Hex;
    }[];
    simulation: {
        blockNumber: string;
        blockHash: `0x${string}`;
    };
}>;
