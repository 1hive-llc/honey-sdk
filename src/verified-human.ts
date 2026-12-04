import { getAddress, type Address, type PublicClient } from 'viem';
import { identityRegistryAbi } from './identity-abis.js';

/** Read the registry at one explicit recent block. Errors are propagated to the caller. */
export async function verifiedHuman(client: PublicClient, registry: Address, human: string, chainId: number): Promise<boolean> {
  if (await client.getChainId() !== chainId) throw new Error('Wrong chain');
  const block = await client.getBlock({ blockTag: 'latest' });
  const now = BigInt(Math.floor(Date.now() / 1000));
  if (block.number === null || (chainId === 100 && (block.timestamp < now - 300n || block.timestamp > now + 60n))) throw new Error('Block unavailable or stale');
  return client.readContract({ address: getAddress(registry), abi: identityRegistryAbi, functionName: 'isVerified', args: [getAddress(human)], blockNumber: block.number });
}
