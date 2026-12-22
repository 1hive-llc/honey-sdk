import { describe, expect, it } from 'vitest';
import { encodeAbiParameters, encodeEventTopics, keccak256, toFunctionSelector, toHex, type Address, type Hex } from 'viem';
import { IDENTITY_BOND, identityManagerAbi } from '../../src/identity-abis.js';
import { buildIntent } from '../../src/intents.js';
import { checkTransaction, type CheckReader } from '../../src/check-transaction.js';
import { checkReceipt } from '../../src/check-receipt.js';
import { LOCAL_FORK_SOURCE, type Deployment } from '../../src/deployments.js';

// Synthetic fixtures only.
const address = (x: string) => `0x${x.repeat(40)}` as Address;
const hash = (x: string) => `0x${x.repeat(64)}` as Hex;
const registry = address('c'), stake = address('d'), sender = address('8');
const deployment: Deployment = { label: 'local-fork', chainId: 31337, checkpoint: { blockNumber: LOCAL_FORK_SOURCE.blockNumber + 1n, blockHash: hash('1') }, sourceCheckpoint: LOCAL_FORK_SOURCE, contracts: { DecisionVoting: { address: address('2'), proxy: { kernel: address('3'), appId: hash('4'), implementation: address('5') } }, Honey: { address: address('7') }, Agreement: { address: address('a'), proxy: { kernel: address('3'), appId: hash('4'), implementation: address('5') } }, IdentityRegistry: { address: registry }, IdentityStakeRegistry: { address: stake }, IdentityArbitrator: { address: address('e') } }, agreementArbitrators: [address('6')], collateralSpender: address('7') };
const base: CheckReader = { async getChainId() { return 31337; }, async getBlockHash(block: bigint) { return block === LOCAL_FORK_SOURCE.blockNumber ? LOCAL_FORK_SOURCE.blockHash : hash(block === LOCAL_FORK_SOURCE.blockNumber + 1n ? '1' : '2'); }, async getCode() { return '0x6001'; }, async getProxyKernel() { return address('3'); }, async getProxyAppId() { return hash('4'); }, async getApp() { return address('5'); }, async getUupsImplementation() { return address('5'); }, async latestBlock() { return { number: LOCAL_FORK_SOURCE.blockNumber + 2n, hash: hash('2') }; }, async simulate() { return { success: true, gas: 100n, effects: { before: 0n, after: 10n } }; }, async agreementArbitrator() { return address('6'); }, async agreementDispute() { return 1n; }, async keeperSortition() { return address('9'); }, async checkKeeperIncrease() {}, async checkIdentityBindings() {} } as unknown as CheckReader;
const reader = (allowance: bigint, opts: { manager?: Address; bond?: bigint; after?: bigint } = {}): CheckReader => ({ ...base,
  async identityManagerAllowance() { return { manager: opts.manager ?? registry, allowance, bond: opts.bond ?? 10n }; },
  async simulate() { return { success: true, gas: 100n, effects: { before: allowance, after: opts.after ?? 10n } }; } });
const permission = { kind: 'identity.approveManager', amount: '10' };
const input = { intent: permission, from: sender, deployment, gasCap: 1000n };

describe('identity bond manager permission', () => {
  it('locks selectors and context to honey-protocol e4601d2 abi/v0.2.0/StakeRegistry.json', () => {
    expect(toFunctionSelector('approveManager(bytes32,address,uint256)')).toBe('0xe7768c49');
    expect(toFunctionSelector('managerAllowance(address,bytes32,address)')).toBe('0x8b522725');
    expect(toFunctionSelector('contextManager(bytes32)')).toBe('0xadbcdcf7');
    expect(IDENTITY_BOND).toBe(keccak256(toHex('honey-v2.stake-context.identity-bond')));
    const built = buildIntent(permission, { identityManager: registry });
    expect(built).toMatchObject({ contract: 'IdentityStakeRegistry', method: 'approveManager' });
    expect(built.data.slice(0, 10)).toBe('0xe7768c49');
    expect(built.data.toLowerCase()).toContain(IDENTITY_BOND.slice(2).toLowerCase());
    expect(built.data.toLowerCase()).toContain(registry.slice(2).toLowerCase());
  });
  it('refuses an unpinned manager, zero or unlimited permission', () => {
    expect(() => buildIntent(permission, {})).toThrow('pinned identity registry');
    expect(() => buildIntent({ ...permission, amount: '0' }, { identityManager: registry })).toThrow('exact amount');
    expect(() => buildIntent({ ...permission, amount: String((1n << 256n) - 1n) }, { identityManager: registry })).toThrow('exact amount');
  });
  it('sets the exact bond from zero or a partial permission and re-reads it', async () => {
    await expect(checkTransaction({ ...input, reader: reader(0n) })).resolves.toMatchObject({ to: stake, intent: permission });
    await expect(checkTransaction({ ...input, reader: reader(4n) })).resolves.toMatchObject({ to: stake });
    await expect(checkTransaction({ ...input, intent: { ...permission, amount: '6' }, reader: reader(4n) })).rejects.toThrow('must equal the application bond');
    await expect(checkTransaction({ ...input, reader: reader(0n, { after: 9n }) })).rejects.toThrow('Expected effect mismatch');
  });
  it('skips when sufficient and fails closed on wrong manager or unsupported deployment', async () => {
    await expect(checkTransaction({ ...input, reader: reader(10n) })).rejects.toThrow('already sufficient');
    await expect(checkTransaction({ ...input, reader: reader(0n, { manager: address('f') }) })).rejects.toThrow('manager mismatch');
    await expect(checkTransaction({ ...input, reader: base })).rejects.toThrow('manager is unavailable');
    const { IdentityRegistry: _r, ...contracts } = deployment.contracts;
    await expect(checkTransaction({ ...input, deployment: { ...deployment, contracts }, reader: reader(0n) })).rejects.toThrow();
  });
  it('keeps the legacy identity paths unchanged', async () => {
    const r = { ...base, async simulate() { return { success: true, gas: 100n, effects: { before: 0n, after: 5n } }; } };
    await expect(checkTransaction({ ...input, intent: { kind: 'identity.deposit', amount: '5' }, reader: r })).resolves.toMatchObject({ to: stake });
    await expect(checkTransaction({ ...input, intent: { kind: 'identity.apply', evidenceHash: hash('1') }, reader: { ...base, async simulate() { return { success: true, gas: 100n, effects: { before: 0n, after: 1n } }; } } })).resolves.toMatchObject({ to: registry });
  });
  it('accepts only the matching ManagerApproved receipt', async () => {
    const tx = await checkTransaction({ ...input, reader: reader(0n) });
    const log = (manager: Address, amount: bigint, account: Address = sender) => ({ address: stake, topics: encodeEventTopics({ abi: identityManagerAbi, eventName: 'ManagerApproved', args: { account, context: IDENTITY_BOND, manager } }) as Hex[], data: encodeAbiParameters([{ type: 'uint256' }], [amount]) });
    expect(() => checkReceipt(tx, deployment, { status: 'success', logs: [log(registry, 10n)] })).not.toThrow();
    expect(() => checkReceipt(tx, deployment, { status: 'success', logs: [log(address('f'), 10n)] })).toThrow();
    expect(() => checkReceipt(tx, deployment, { status: 'success', logs: [log(registry, 9n)] })).toThrow();
    expect(() => checkReceipt(tx, deployment, { status: 'success', logs: [log(registry, 10n, address('9'))] })).toThrow();
    expect(() => checkReceipt(tx, deployment, { status: 'success', logs: [{ ...log(registry, 10n), address: address('f') }] })).toThrow();
    expect(() => checkReceipt(tx, deployment, { status: 'reverted', logs: [log(registry, 10n)] })).toThrow();
  });
});
