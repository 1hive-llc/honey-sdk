import { describe, expect, it, vi } from 'vitest';
import type { Address, Hex } from 'viem';
import { LOCAL_FORK_SOURCE, type Deployment } from '../../src/deployments.js';

// Synthetic fixtures only. Reader and per-step check are stubbed so the plan's sequencing is tested in isolation.
const address = (x: string) => `0x${x.repeat(40)}` as Address;
const hash = (x: string) => `0x${x.repeat(64)}` as Hex;
const sender = address('8');
const deployment = { label: 'test-dao', chainId: 100, checkpoint: { blockNumber: LOCAL_FORK_SOURCE.blockNumber + 1n, blockHash: hash('1') }, contracts: { IdentityRegistry: { address: address('c') }, IdentityStakeRegistry: { address: address('d') } } } as unknown as Deployment;
const plan = vi.hoisted(() => ({ allowance: 0n, available: 0n, bond: 10n, readerBond: 10n }));
vi.mock('../../src/check-reader.js', () => ({ checkReader: () => ({
  async latestBlock() { return { number: 5n, hash: `0x${'2'.repeat(64)}` }; },
  async requiredApproval() { return { required: 10n, allowance: 0n }; },
  async identityManagerAllowance() { return { manager: `0x${'c'.repeat(40)}`, allowance: plan.allowance, bond: plan.readerBond }; } }) }));
vi.mock('../../src/check-transaction.js', () => ({ checkTransaction: async ({ intent }: { intent: { kind: string } }) => ({ intent, to: `0x${'1'.repeat(40)}`, data: '0x' }) }));
describe('identity funding plan', async () => {
  const { checkFundingPlan } = await import('../../src/web/funding-plan.js');
  const client = { async readContract({ functionName }: { functionName: string }) { return functionName === 'applicationBond' ? plan.bond : plan.available; } } as never;
  const testDao = deployment;
  const kinds = (r: { calls: { intent: { kind: string } }[] }) => r.calls.map(c => c.intent.kind);
  const apply = { kind: 'identity.apply', evidenceHash: hash('1') };
  it('inserts the bond permission after approve and deposit, before apply', async () => {
    Object.assign(plan, { allowance: 0n, available: 0n, bond: 10n, readerBond: 10n });
    const r = await checkFundingPlan(client, testDao, sender, { kind: 'token.approve', funding: 'identity.deposit', amount: '10' }, { kind: 'identity.deposit', amount: '10' }, apply);
    expect(kinds(r)).toEqual(['token.approve', 'identity.deposit', 'identity.approveManager', 'identity.apply']);
    expect(r.calls[2]!.intent).toEqual({ kind: 'identity.approveManager', amount: '10' });
  });
  it('sets the exact bond over a partial permission and skips a sufficient one', async () => {
    Object.assign(plan, { allowance: 3n, available: 0n });
    const partial = await checkFundingPlan(client, testDao, sender, { kind: 'identity.deposit', amount: '10' }, undefined, apply);
    expect(partial.calls.map(c => c.intent)).toContainEqual({ kind: 'identity.approveManager', amount: '10' });
    Object.assign(plan, { allowance: 10n });
    expect(kinds(await checkFundingPlan(client, testDao, sender, { kind: 'identity.deposit', amount: '10' }, undefined, apply))).toEqual(['identity.deposit', 'identity.apply']);
  });
  it('supports a sufficient deposit with only the permission step', async () => {
    Object.assign(plan, { allowance: 0n, available: 10n });
    expect(kinds(await checkFundingPlan(client, testDao, sender, { kind: 'identity.approveManager', amount: '10' }, undefined, apply))).toEqual(['identity.approveManager', 'identity.apply']);
    await expect(checkFundingPlan(client, testDao, sender, { kind: 'identity.approveManager', amount: '7' }, undefined, apply)).rejects.toThrow('bond permission changed');
    Object.assign(plan, { available: 9n });
    await expect(checkFundingPlan(client, testDao, sender, { kind: 'identity.approveManager', amount: '10' }, undefined, apply)).rejects.toThrow('deposit changed');
  });
  it('refuses stale deposit or bond input', async () => {
    Object.assign(plan, { allowance: 0n, available: 0n, bond: 12n, readerBond: 12n });
    await expect(checkFundingPlan(client, testDao, sender, { kind: 'identity.deposit', amount: '10' }, undefined, apply)).rejects.toThrow('deposit changed');
    Object.assign(plan, { bond: 10n, readerBond: 11n });
    await expect(checkFundingPlan(client, testDao, sender, { kind: 'identity.deposit', amount: '10' }, undefined, apply)).rejects.toThrow('deposit changed');
  });
});
