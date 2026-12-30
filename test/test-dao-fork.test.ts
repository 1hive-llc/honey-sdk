// prototype: read-only loopback fork of an unchanged chain-100 test-dao manifest.
import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import type { Address, Hex } from 'viem';
import { parseTestDaoForkPin, parseTestDaoManifest, testDaoForkDeployment, verifyTestDaoFork, verifyTestDaoManifest, type TestDaoReader } from '../src/test-dao-manifest.js';
import { validateDeployment, type Deployment } from '../src/deployments.js';
import { checkTransaction } from '../src/check-transaction.js';
import { ONEHIVE } from '../src/addresses.js';

const raw = JSON.parse(await readFile(new URL('./fixtures/test-dao.synthetic.json', import.meta.url), 'utf8'));
const m = parseTestDaoManifest(raw);
const sourceHash = m.sourceBlock.blockHash as Hex;
const pin = { blockNumber: m.sourceBlock.blockNumber + 1000, blockHash: ('0x' + 'ab'.repeat(32)) as Hex };
const hashes = new Map<bigint, Hex>([[BigInt(m.sourceBlock.blockNumber), sourceHash], [BigInt(pin.blockNumber), pin.blockHash]]);
const fork = (chainId = 31337, h: Map<bigint, Hex> = hashes): TestDaoReader => ({
  async getChainId() { return chainId; }, async getBlockHash(n) { return h.get(n) ?? null; }, async code() { return '0x6000'; },
  async getProxyKernel(proxy) { return Object.values(m.contracts).find(p => p.address === proxy)!.proxy!.kernel as Address; },
  async getProxyAppId(proxy) { return Object.values(m.contracts).find(p => p.address === proxy)!.proxy!.appId as Hex; },
  async getApp(_k, appId) { return Object.values(m.contracts).find(p => p.proxy?.appId === appId)!.proxy!.implementation as Address; },
  async getUupsImplementation(proxy) { return Object.values(m.contracts).find(p => p.address === proxy)!.uupsImplementation as Address; },
  async currentAgreementArbitrator() { return m.agreementArbitrators[0] as Address; },
  async stakingFactory() { return m.agreementStakingFactory as Address; },
  async stakingInstance() { return '0x000000000000000000000000000000000000f501' as Address; }
});

describe('test-dao fork binding (opt-in, read-only)', () => {
  it('verifies the unchanged manifest on chain 31337 at the pin, keeping both checkpoints', async () => {
    const d = await verifyTestDaoFork(m, pin, fork());
    expect(d).toMatchObject({ label: 'test-dao-fork', chainId: 31337, checkpoint: { blockNumber: BigInt(pin.blockNumber), blockHash: pin.blockHash }, sourceCheckpoint: { blockNumber: BigInt(m.sourceBlock.blockNumber), blockHash: sourceHash } });
    expect(d.contracts).toMatchObject(Object.fromEntries(Object.entries(m.contracts).map(([k, v]) => [k, { address: v.address }])));
  });
  it('refuses the wrong chain', async () => {
    for (const id of [100, 10200, 1]) await expect(verifyTestDaoFork(m, pin, fork(id))).rejects.toThrow('test-dao fork chain ID mismatch.');
  });
  it('refuses a wrong or missing pin hash and a wrong source hash', async () => {
    await expect(verifyTestDaoFork(m, { ...pin, blockHash: ('0x' + 'cd'.repeat(32)) as Hex }, fork())).rejects.toThrow('test-dao fork pin hash mismatch.');
    await expect(verifyTestDaoFork(m, { ...pin, blockNumber: pin.blockNumber + 1 }, fork())).rejects.toThrow('test-dao fork pin hash mismatch.');
    const badSource = new Map(hashes); badSource.set(BigInt(m.sourceBlock.blockNumber), ('0x' + 'ee'.repeat(32)) as Hex);
    await expect(verifyTestDaoFork(m, pin, fork(31337, badSource))).rejects.toThrow('test-dao source block hash mismatch.');
  });
  it('refuses a pin before the source block and an observed block before the pin', async () => {
    expect(() => testDaoForkDeployment(m, { ...pin, blockNumber: m.sourceBlock.blockNumber - 1 })).toThrow('test-dao fork pin precedes the manifest source block.');
    await expect(verifyTestDaoFork(m, pin, fork(), BigInt(pin.blockNumber) - 1n)).rejects.toThrow('Block precedes test-dao fork pin.');
  });
  it('refuses a changed implementation at a later observed block', async () => {
    const r = fork(); const later = BigInt(pin.blockNumber) + 5n;
    await expect(verifyTestDaoFork(m, pin, { ...r, getApp: (k, id, b) => b === later ? Promise.resolve('0x0000000000000000000000000000000000000001') : r.getApp(k, id, b) }, later)).rejects.toThrow('Proxy implementation mismatch');
  });
  it('parses only a strict { blockNumber, blockHash } pin', () => {
    expect(parseTestDaoForkPin(pin)).toEqual(pin);
    for (const bad of [{ ...pin, rpcUrl: 'http://127.0.0.1:8545' }, { blockNumber: pin.blockNumber }, { ...pin, blockHash: '0x12' }, { ...pin, blockNumber: -1 }])
      expect(() => parseTestDaoForkPin(bad)).toThrow('Invalid test-dao fork pin');
  });
  it('keeps the public manifest chain-100 only', () => {
    expect(() => parseTestDaoManifest({ ...raw, chainId: 31337 })).toThrow('Invalid test-dao manifest');
  });
  it('validateDeployment refuses fork-label misuse and production contracts', () => {
    const d = testDaoForkDeployment(m, pin);
    expect(() => validateDeployment({ ...d, chainId: 100 })).toThrow('Test DAO fork requires chain 31337');
    const { sourceCheckpoint: _s, ...noSource } = d;
    expect(() => validateDeployment(noSource as Deployment)).toThrow('Test DAO fork requires chain 31337');
    const { checkpoint: _c, ...noPin } = d;
    expect(() => validateDeployment(noPin as Deployment)).toThrow('Test DAO fork requires chain 31337');
    const prod = { ...d, contracts: { ...d.contracts, Agreement: { ...d.contracts.Agreement!, address: ONEHIVE.AGREEMENT as Address } } };
    expect(() => validateDeployment(prod)).toThrow('Production contract cannot be bound as test-dao.');
  });
  it('cannot authorize a transaction', async () => {
    const d = testDaoForkDeployment(m, pin);
    await expect(checkTransaction({ intent: {}, from: '0x0000000000000000000000000000000000000abc', deployment: d, gasCap: 1n, reader: {} as never })).rejects.toThrow('Signing requires a validated local fork or test DAO.');
  });
});

describe('existing modes unchanged', () => {
  it('test-dao still verifies on chain 100 and still refuses chain 31337', async () => {
    const r100 = fork(100);
    expect((await verifyTestDaoManifest(m, r100)).label).toBe('test-dao');
    await expect(verifyTestDaoManifest(m, fork(31337))).rejects.toThrow('test-dao chain ID mismatch.');
  });
  it('test-dao deployment still refuses chain 31337 and local-fork still requires a reviewed source', () => {
    const d: Deployment = { label: 'test-dao', chainId: 31337, contracts: { Agreement: { address: '0x0000000000000000000000000000000000000a01' } }, agreementArbitrators: ['0x0000000000000000000000000000000000000a02'], checkpoint: { blockNumber: 1n, blockHash: sourceHash } };
    expect(() => validateDeployment(d)).toThrow('Test DAO requires chain 100 and a source checkpoint.');
    expect(() => validateDeployment({ ...d, label: 'local-fork', sourceCheckpoint: { blockNumber: 1n, blockHash: sourceHash } })).toThrow('Unreviewed fork source pin');
  });
});
