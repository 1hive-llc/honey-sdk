import { type TransactionReceipt } from 'viem';
import type { DeploymentBinding } from '../web/shared-policy.js';
import type { TxPreview } from './schemas.js';
/** Shared check for an existing CLI preview. */
export declare function checkPreview(tx: TxPreview, { client, deployment }: DeploymentBinding): Promise<{
    presentation: string;
    calls?: {
        intent: import("../intents.js").Intent;
        to: import("viem").Address;
        data: import("viem").Hex;
    }[];
    deployment: import("../deployments.js").Deployment["label"];
    from: import("viem").Address;
    to: import("viem").Address;
    data: import("viem").Hex;
    value: "0";
    intent: import("../intents.js").Intent;
    fundingIntent?: import("../intents.js").Intent;
    keeperSortition?: import("viem").Address;
    collateralAtRisk?: string;
    collateralToken?: import("viem").Address;
    expectedStake?: string;
    contract: string;
    method: string;
    simulation: {
        blockNumber: string;
        blockHash: import("viem").Hex;
        gas: string;
        status: "success";
    };
}>;
/** Check the mined receipt and actual transaction against the previously checked intent. */
export declare function checkMinedPreview(receipt: TransactionReceipt, checked: import('../check-transaction.js').CheckedTransaction, { client, deployment }: DeploymentBinding): Promise<{
    status: "success";
    blockNumber: string;
    gasUsed: string;
}>;
