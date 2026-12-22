import { decodeFunctionData, getAddress, maxUint256, padHex, parseAbi, toHex, keccak256 } from 'viem';
import { describe, expect, it } from 'vitest';
import { checkWebIntent, checkWebReceipt } from '../../src/web/shared-policy.js';
import {
  model, deployment, from, approve, deposit, permission, apply, registry, ledger, arbitrator, honey, bond, context, block
} from './identity-plan-fixture.js';

const pinned = { ...deployment, contracts: {
  ...deployment.contracts, IdentityRegistry: { address: registry, uupsImplementation: honey }
} };

describe('identity application through the stateful funding policy', () => {
  it('checks all four calls and both manager reads in the state left by prior calls', async () => {
    const { plan, simulations } = model();
    const { calls, simulation } = await plan();
    expect(simulation).toEqual({ blockNumber: '200', blockHash: block.hash });
    expect(calls.map(call => call.intent)).toEqual([approve, deposit, permission, apply]);
    expect(calls.map(call => getAddress(call.to))).toEqual([honey, ledger, ledger, registry]);
    expect(decodeFunctionData({ abi: parseAbi(['function approveManager(bytes32,address,uint256)']), data: calls[2]!.data })).toEqual({
      functionName: 'approveManager', args: [context, registry, bond]
    });
    expect(simulations).toContainEqual(['approve', 'deposit', 'managerAllowance', 'approveManager', 'managerAllowance']);
    expect(simulations.at(-1)).toEqual(['approve', 'deposit', 'approveManager', 'latestApplicationOf', 'applyForVerification', 'latestApplicationOf']);
  });

  it('retains a required token allowance reset before the four steps', async () => {
    const reset = { ...approve, amount: '0' };
    const { calls } = await model({ allowance: 1n }).plan(reset, deposit);
    expect(calls.map(c => c.intent)).toEqual([reset, approve, deposit, permission, apply]);
  });

  it('uses only the missing deposit but replaces a partial permission with the entire bond', async () => {
    const { calls } = await model({ available: 5n, allowance: bond, permission: 3n }).plan({ ...deposit, amount: String(bond - 5n) });
    expect(calls.map(c => c.intent)).toEqual([{ ...deposit, amount: String(bond - 5n) }, permission, apply]);
  });

  it('skips an adequate permission and supports apply alone when already funded', async () => {
    const { calls } = await model({ permission: bond }).plan();
    expect(calls.map(c => c.intent)).toEqual([approve, deposit, apply]);
    await expect(model({ permission: bond + 1n, available: bond }).check(apply)).resolves.toMatchObject({ intent: apply });
  });

  it('grants then applies with a funded deposit, and fails without the grant', async () => {
    const { plan, check } = model({ available: bond });
    expect((await plan(permission)).calls.map(c => c.intent)).toEqual([permission, apply]);
    await expect(check(apply)).rejects.toThrow(/LockNotApproved/);
  });

  it('checks the manager implementation even for a standalone permission', async () => {
    const { client } = model({ available: bond });
    await expect(checkWebIntent({ client, deployment: pinned }, from, permission))
      .rejects.toThrow('Proxy implementation mismatch for IdentityRegistry');
  });

  it('rejects changed prerequisites, the wrong context manager and a successful no-op', async () => {
    await expect(model({ available: 1n }).plan()).rejects.toThrow('deposit changed');
    await expect(model({ bond: bond + 1n }).plan()).rejects.toThrow('deposit changed');
    await expect(model({ available: bond, permission: bond }).plan(permission)).rejects.toThrow('permission changed');
    await expect(model({ available: bond, permission: 1n }).plan({ ...permission, amount: String(bond - 1n) })).rejects.toThrow('permission changed');
    await expect(model({ manager: arbitrator }).plan()).rejects.toThrow('manager mismatch');
    await expect(model({ ignoreGrant: true }).plan()).rejects.toThrow('Expected effect mismatch');
  });
});

describe('identity manager web action', () => {
  it('quotes short permission, agrees with policy calldata and blocks premature apply', async () => {
    const { flow, check } = model({ available: bond, permission: 1n });
    await expect(flow({})).resolves.toMatchObject({ managerAllowance: '1', managerPermissionNeeded: true });
    const { data } = await check(permission);
    await expect(flow({ action: 'approve-manager', amount: permission.amount })).resolves.toMatchObject({ tx: { to: ledger, data } });
    await expect(flow({ action: 'approve-manager', amount: String(bond - 1n) })).rejects.toThrow('identity-not-ready');
    await expect(flow({ action: 'apply', evidenceHash: apply.evidenceHash })).rejects.toThrow('identity-not-ready');
  });

  it('rejects a stale grant and allows apply when both prerequisites are met', async () => {
    const { flow } = model({ available: bond, permission: bond });
    await expect(flow({})).resolves.toMatchObject({ managerPermissionNeeded: false });
    await expect(flow({ action: 'approve-manager', amount: permission.amount })).rejects.toThrow('identity-not-ready');
    await expect(flow({ action: 'apply', evidenceHash: apply.evidenceHash })).resolves.toMatchObject({ tx: { to: registry } });
  });

  it('does not prepare a permission for the wrong manager', async () => {
    const { flow } = model({ manager: arbitrator });
    await expect(flow({})).resolves.toMatchObject({ managerAllowance: null, managerPermissionNeeded: null });
    await expect(flow({ action: 'approve-manager', amount: permission.amount })).rejects.toThrow('identity-not-ready');
  });

  it('never prepares an unlimited grant even if the bond equals uint256 max', async () => {
    const { flow, check } = model({ bond: maxUint256 });
    const amount = String(maxUint256);
    await expect(check({ ...permission, amount })).rejects.toThrow('exact amount');
    await expect(flow({ action: 'approve-manager', amount })).rejects.toThrow('identity-not-ready');
  });
});

describe('identity permission receipt', () => {
  const hash = keccak256(toHex('synthetic transaction'));
  const topic = keccak256(toHex('ManagerApproved(address,bytes32,address,uint256)'));
  const log = { address: ledger, topics: [topic, padHex(from), context, padHex(registry)], data: toHex(bond, { size: 32 }) };

  it('verifies a direct or grouped call, including the indexed context and receipt block', async () => {
    const { data } = await model().check(permission);
    const mined = { data, log };
    const client = model({ mined }).client;
    await expect(checkWebReceipt({ client, deployment }, from, permission, hash)).resolves.toMatchObject({ status: 'success' });
    const batch = model({ mined: { ...mined, batch: true } }).client;
    await expect(checkWebReceipt({ client: batch, deployment }, from, permission, hash, undefined, true)).resolves.toMatchObject({ status: 'success' });
    const wrong = { ...log, topics: [topic, padHex(from), hash, padHex(registry)] };
    const mismatch = model({ mined: { data, log: wrong } }).client;
    await expect(checkWebReceipt({ client: mismatch, deployment }, from, permission, hash)).rejects.toThrow('Receipt events');
    const stale = model({ mined: { ...mined, blockHash: hash } }).client;
    await expect(checkWebReceipt({ client: stale, deployment }, from, permission, hash)).rejects.toThrow('Receipt block changed');
  });

  it('rejects a matching event if the manager implementation pin no longer matches', async () => {
    const { data } = await model().check(permission);
    const { client } = model({ mined: { data, log } });
    await expect(checkWebReceipt({ client, deployment: pinned }, from, permission, hash))
      .rejects.toThrow('Proxy implementation mismatch for IdentityRegistry');
  });
});
