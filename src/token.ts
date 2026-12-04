import { parseAbi } from 'viem';
import type { ChainClient } from './onehive/clients/chain.js';
import { disputableVotingAbi } from './abis/disputableVoting.js';
import { erc20Abi } from './abis/erc20.js';
type Address = `0x${string}`;
type BalanceRequest = { address: Address; abi: typeof erc20Abi; functionName: 'balanceOf'; args: readonly [Address]; blockNumber: bigint };
/** Read a token balance from a caller-supplied client at a specific block. */
export function readTokenBalance(read: (request: BalanceRequest) => Promise<bigint>, token: Address, account: Address, blockNumber: bigint): Promise<bigint> {
  return read({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [account], blockNumber });
}

const tokenGetters = parseAbi([
  'function requestToken() view returns (address)',
  'function stableToken() view returns (address)',
  'function stakeToken() view returns (address)'
]);

export async function readTokenMetadata(client: ChainClient, address: Address) {
  const [symbol, decimals] = await Promise.all([
    client.readContract<string>({ address, abi: erc20Abi, functionName: 'symbol', args: [] }),
    client.readContract<number>({ address, abi: erc20Abi, functionName: 'decimals', args: [] })
  ]);
  if (!/^0x[0-9a-f]{40}$/i.test(address) || /^0x0{40}$/i.test(address) ||
      typeof symbol !== 'string' || !/^[a-zA-Z0-9._-]{1,16}$/.test(symbol) ||
      !Number.isInteger(decimals) || decimals < 0 || decimals > 255) return null;
  return { address, symbol, decimals };
}

export async function readConvictionTokenMetadata(client: ChainClient, conviction: Address, getter: 'requestToken' | 'stableToken' | 'stakeToken') {
  try {
    const address = await client.readContract<Address>({ address: conviction, abi: tokenGetters, functionName: getter, args: [] });
    return await readTokenMetadata(client, address);
  } catch { return null; }
}

export async function readDecisionTokenMetadata(client: ChainClient, decision: Address, expected?: Address) {
  try {
    const [address, candidate] = await Promise.all([
      client.readContract<Address>({ address: decision, abi: disputableVotingAbi, functionName: 'token', args: [] }),
      expected ? readTokenMetadata(client, expected).catch(() => null) : null
    ]);
    if (candidate && candidate.address.toLowerCase() === address.toLowerCase()) return { ...candidate, address };
    return await readTokenMetadata(client, address);
  } catch { return null; }
}
