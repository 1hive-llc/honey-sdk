import { expect, it } from 'vitest';
import { identityStatus } from '../src/identity-status.js';
import type { ChainClient } from '../src/onehive/clients/chain.js';
const account = '0xd166000000000000000000000000000000000018' as const;
it.each([[99n,'pending'],[100n,'ready-to-finalize']])('derives application state at the checkpoint timestamp', async (time, expected) => {
  const calls: bigint[] = [];
  const client = { async readContract(req: any) { calls.push(req.blockNumber); if (req.functionName === 'latestApplicationOf') return 1n; if (req.functionName === 'isVerified') return false; if (req.functionName === 'statusOf') return 0; return [account,account,'0x',1n,100n,1,account,account,0n,'0x','0x',0n]; } } as unknown as ChainClient;
  expect(await identityStatus(client,account,account,42n,time)).toMatchObject({applicationStatus:expected,challengeDeadline:'100',verified:false});
  expect(calls).toEqual([42n,42n,42n,42n]);
});


it('returns the challenged application dispute ID, including zero', async () => {
  const client = { async readContract(req: any) {
    if (req.functionName === 'latestApplicationOf') return 1n;
    if (req.functionName === 'isVerified') return false;
    if (req.functionName === 'statusOf') return 0;
    return [account,account,'0x',1n,100n,2,account,account,0n,'0x','0x',0n];
  } } as unknown as ChainClient;
  expect(await identityStatus(client,account,account,42n,50n)).toMatchObject({applicationStatus:'challenged',disputeId:'0'});
});

it('returns the unregistered account without reading an application', async () => {
  const calls: string[] = [];
  const client = { async readContract(req: any) { calls.push(req.functionName); if (req.functionName === 'latestApplicationOf') return 0n; if (req.functionName === 'isVerified') return false; if (req.functionName === 'statusOf') return 0; throw Error('unexpected application read'); } } as unknown as ChainClient;
  expect(await identityStatus(client,account,account,42n,50n)).toEqual({account,applicationId:'0',applicationStatus:'none',challengeDeadline:null,verified:false,identityStatus:0});
  expect(calls).toEqual(['latestApplicationOf','isVerified','statusOf']);
});
