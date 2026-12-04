import { http } from 'viem';
import type { ChainId } from '../schemas.js';

export function validateRpcUrl(value: string, loopbackOnly = false): URL {
  const url = new URL(value);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || (loopbackOnly && !loopback)) {
    throw new Error('RPC requires an HTTP(S) URL without credentials and a loopback host for local forks.');
  }
  return url;
}

export function rpcTransport(chainId: ChainId, rpcUrl: string) {
  validateRpcUrl(rpcUrl, chainId === 31337);
  return http(rpcUrl, chainId === 31337 ? { fetchOptions: { redirect: 'error' }, retryCount: 0 } : undefined);
}
