import type { Address } from 'viem';
import { actor } from './fixture.js';
import { expect, it } from 'vitest';
import { executedWalletCall } from '../../src/web/shared-policy.js';

it('accepts only the exact zero-value account call from a successful wallet execution path', () => {
  const sender = actor, target = ('0x'+'22'.repeat(20)) as Address, data = '0x1234';
  const call = {type:'CALL',from:sender,to:target,input:data,value:'0x0'};
  expect(executedWalletCall({type:'CALL',calls:[call]},sender,target,data)).toBe(true);
  for (const patch of [{type:'DELEGATECALL'},{from:target},{to:sender},{input:'0x5678'},{value:'0x1'},{error:'reverted'}])
    expect(executedWalletCall({calls:[{...call,...patch}]},sender,target,data)).toBe(false);
  expect(executedWalletCall({calls:[{error:'reverted',calls:[call]}]},sender,target,data)).toBe(false);
});
