import { type Address, type PublicClient } from 'viem';
/** Read the registry at one explicit recent block. Errors are propagated to the caller. */
export declare function verifiedHuman(client: PublicClient, registry: Address, human: string, chainId: number): Promise<boolean>;
