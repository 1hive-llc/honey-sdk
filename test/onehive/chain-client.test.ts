import { custom } from 'viem';
import { describe, expect, it } from 'vitest';
import { createViemChainClient, hasCode } from '../../src/onehive/clients/chain.js';
import type { HexAddress } from '../../src/onehive/schemas.js';

describe('viem chain client', () => {

  it('reads active chain ID and bytecode through viem transport', async () => {
    const calls: string[] = [];
    const client = createViemChainClient({
      chainId: 100,
      rpcUrl: 'mock://gnosis',
      transport: custom({
        async request({ method }) {
          calls.push(method);
          if (method === 'eth_chainId') return '0x64';
          if (method === 'eth_getCode') return '0x60016000';
          throw new Error(`Unexpected RPC method ${method}`);
        }
      })
    });

    await expect(client.getChainId()).resolves.toBe(100);
    await expect(client.getBytecode('0x71850b7E9Ee3f13Ab46d67167341E4bDc905Eef9' as HexAddress)).resolves.toBe('0x60016000');
    expect(calls).toEqual(['eth_chainId', 'eth_getCode']);
  });

  it('detects missing bytecode', async () => {
    const client = createViemChainClient({
      chainId: 100,
      rpcUrl: 'mock://gnosis',
      transport: custom({
        async request({ method }) {
          if (method === 'eth_getCode') return '0x';
          if (method === 'eth_chainId') return '0x64';
          throw new Error(`Unexpected RPC method ${method}`);
        }
      })
    });

    await expect(hasCode(client, '0x71850b7E9Ee3f13Ab46d67167341E4bDc905Eef9' as HexAddress)).resolves.toBe(false);
  });
});
