import { type Abi, type Address, type ContractFunctionArgs, type ContractFunctionName } from 'viem';
import type { Command } from './commands.js';
import { type Snapshot } from './snapshot.js';
export declare function sortitionAddress(s: Snapshot, r: Command): `0x${string}`;
export declare function preview<const A extends Abi, F extends ContractFunctionName<A, 'nonpayable'>>(r: Command, contractName: string, to: Address, abi: A, method: F, args: ContractFunctionArgs<A, 'nonpayable', F> & readonly unknown[], humanSummary: string): import("../onehive/schemas.js").TxPreview;
