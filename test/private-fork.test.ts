import { describe, expect, it } from 'vitest';
import type { Address, Hex, PublicClient } from 'viem';
import { checkTransaction, type CheckReader, type PrivateForkBinding } from '../src/check-transaction.js';
import { checkWebIntent } from '../src/web/shared-policy.js';
import type { Deployment } from '../src/deployments.js';

// regression: private governance mode is opt-in and bound to exact pins and the authenticated actor.
// Synthetic fixtures only: disposable addresses, no client, no network.
const GATE = 'Signing requires a validated local fork or test DAO.';
const h = (n: string) => `0x${n.repeat(64)}` as Hex;
const acct: Address = '0x1111111111111111111111111111111111111111';
const other: Address = '0x2222222222222222222222222222222222222222';
const src = { blockNumber: 100n, blockHash: h('a') };
const fork = { blockNumber: 200n, blockHash: h('b') };
const pin = (address: Address) => ({ address });
const dep = (o: Record<string, unknown> = {}) => ({ label: 'test-dao-fork', chainId: 31337, checkpoint: fork, sourceCheckpoint: src, collateralSpender: '0x3333333333333333333333333333333333333333', contracts: { AgreementStaking: pin('0x4444444444444444444444444444444444444444'), Agreement: pin('0x5555555555555555555555555555555555555555') }, agreementArbitrators: [], tokens: {}, ...o }) as unknown as Deployment;
const reader = { latestBlock: async () => ({ number: 201n, hash: h('c') }) } as unknown as CheckReader;
const pf = (o: Record<string, unknown> = {}) => ({ mode: 'private', label: 'test-dao-fork', chainId: 31337, account: acct, sourceCheckpoint: src, forkCheckpoint: fork, ...o }) as unknown as PrivateForkBinding;
const intent = { kind: 'agreement.approveAndStake', amount: '1000' };
const run = (deployment: Deployment, privateFork?: PrivateForkBinding, from: Address = acct) =>
  checkTransaction({ intent, from, deployment, gasCap: 3_000_000n, reader, ...(privateFork ? { privateFork } : {}) }).then(() => 'ok', (e: Error) => e.message);

describe('private fork binding (opt-in)', () => {
  it('is off by default: test-dao-fork without a binding is refused at the gate', async () => {
    expect(await run(dep())).toBe(GATE);
  });
  it('lets only the exact binding past the gate', async () => {
    expect(await run(dep(), pf())).not.toBe(GATE);
  });
  it('refuses pin mismatches', async () => {
    expect(await run(dep(), pf({ forkCheckpoint: { blockNumber: 200n, blockHash: h('d') } }))).toBe(GATE);
    expect(await run(dep(), pf({ forkCheckpoint: { blockNumber: 201n, blockHash: h('b') } }))).toBe(GATE);
    expect(await run(dep(), pf({ sourceCheckpoint: { blockNumber: 101n, blockHash: h('a') } }))).toBe(GATE);
    expect(await run(dep(), pf({ forkCheckpoint: '*' }))).toBe(GATE);
    expect(await run(dep(), pf({ forkCheckpoint: { blockNumber: 200n, blockHash: '0xbb' } }))).toBe(GATE);
    expect(await run(dep({ sourceCheckpoint: undefined }), pf())).toBe(GATE);
  });
  it('refuses chain, label and mode mismatches', async () => {
    expect(await run(dep({ chainId: 100 }), pf())).toBe(GATE);
    expect(await run(dep(), pf({ chainId: 100 }))).toBe(GATE);
    expect(await run(dep({ label: 'production' }), pf({ label: 'production' }))).toBe(GATE);
    expect(await run(dep(), pf({ mode: 'public' }))).toBe(GATE);
  });
  it('refuses an actor mismatch', async () => {
    expect(await run(dep(), pf({ account: other }))).toBe(GATE);
    expect(await run(dep(), pf(), other)).toBe(GATE);
    expect(await run(dep(), pf({ account: 'not-an-address' }))).toBe(GATE);
  });
  it('leaves local-fork unchanged', async () => {
    expect(await run(dep({ label: 'local-fork' }))).not.toBe(GATE);
  });
  it('checkWebIntent forwards the binding only when present', async () => {
    const client = {} as PublicClient;
    const viaWeb = (privateFork?: PrivateForkBinding, from: Address = acct) =>
      checkWebIntent({ client, deployment: dep(), ...(privateFork ? { privateFork } : {}) }, from, intent).then(() => 'ok', (e: Error) => e.message);
    expect(await viaWeb()).toBe(GATE);
    expect(await viaWeb(pf())).not.toBe(GATE);
    expect(await viaWeb(pf(), other)).toBe(GATE);
  });
});
