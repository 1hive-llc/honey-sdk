import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { parseTestDaoManifest, testDaoReader, verifyTestDaoManifest, type TestDaoReader } from '../src/test-dao-manifest.js';
import type { Address, Hex } from 'viem';
import { ONEHIVE } from '../src/addresses.js';
const fixture = new URL('./fixtures/test-dao.synthetic.json', import.meta.url);
const m = parseTestDaoManifest(JSON.parse(await readFile(fixture, 'utf8')));
const hash = m.sourceBlock.blockHash as Hex;
const reader: TestDaoReader = {
  async getChainId() { return 100; }, async getBlockHash() { return hash; }, async code() { return '0x6000'; },
  async getProxyKernel(proxy) { return Object.values(m.contracts).find(p => p.address === proxy)!.proxy!.kernel as Address; },
  async getProxyAppId(proxy) { return Object.values(m.contracts).find(p => p.address === proxy)!.proxy!.appId as Hex; },
  async getApp(_kernel, appId) { return Object.values(m.contracts).find(p => p.proxy?.appId === appId)!.proxy!.implementation as Address; },
  async getUupsImplementation(proxy) { return Object.values(m.contracts).find(p => p.address === proxy)!.uupsImplementation as Address; },
  async currentAgreementArbitrator() { return m.agreementArbitrators[0] as Address; },
  async stakingFactory() { return m.agreementStakingFactory as Address; },
  async stakingInstance() { return '0x000000000000000000000000000000000000f501' as Address; }
};
describe('synthetic test-dao manifest', () => {
  it('loads and verifies all pins at the source block', async () => { expect((await verifyTestDaoManifest(m, reader)).label).toBe('test-dao'); });
  it('keeps the factory optional and rejects a mismatched or missing factory and instance', async () => {
    const without = {...m}; delete without.agreementStakingFactory;
    expect((await verifyTestDaoManifest(without, reader)).contracts.AgreementStaking).toBeUndefined();
    await expect(verifyTestDaoManifest(m, {...reader, async stakingFactory() { return '0x000000000000000000000000000000000000f502'; }})).rejects.toThrow('test-dao Agreement staking factory mismatch.');
    await expect(verifyTestDaoManifest(m, {...reader, async stakingInstance() { return '0x0000000000000000000000000000000000000000'; }})).rejects.toThrow('test-dao Agreement staking instance is unavailable.');
  });
  it('refuses a changed implementation at the observed block while the original checkpoint still matches', async () => {
    const source = BigInt(m.sourceBlock.blockNumber);
    const changed: TestDaoReader = { ...reader, getApp: (kernel, id, block) =>
      block === source ? reader.getApp(kernel, id, block) : Promise.resolve('0x0000000000000000000000000000000000000001') };
    await expect(verifyTestDaoManifest(m, changed)).resolves.toMatchObject({label:'test-dao'});
    await expect(verifyTestDaoManifest(m, changed, source + 1n)).rejects.toThrow('Proxy implementation mismatch');
  });
  it('refuses rpcUrl in the public manifest', () => {
    expect(() => parseTestDaoManifest({...m, rpcUrl:'https://example.invalid/secret'})).toThrow('test-dao manifest must not contain rpcUrl; pass the RPC endpoint separately.');
    const withoutDiscovery = {...m}; delete withoutDiscovery.discovery;
    expect(parseTestDaoManifest(withoutDiscovery).discovery).toBeUndefined();
  });
  it('refuses an unsafe RPC endpoint without making a request', () => {
    expect(() => testDaoReader('http://example.invalid')).toThrow('RPC endpoint must be HTTPS or loopback HTTP without credentials.');
    expect(() => testDaoReader('https://user:pass@example.invalid')).toThrow('RPC endpoint must be HTTPS or loopback HTTP without credentials.');
  });
  it('refuses wrong chain', async () => { await expect(verifyTestDaoManifest(m, {...reader, async getChainId() { return 1; }})).rejects.toMatchObject({message:'test-dao chain ID mismatch.'}); });
  it('refuses wrong source block hash', async () => { await expect(verifyTestDaoManifest(m, {...reader, async getBlockHash() { return `0x${'1'.repeat(64)}`; }})).rejects.toMatchObject({message:'test-dao source block hash mismatch.'}); });
  it('refuses missing code', async () => { await expect(verifyTestDaoManifest(m, {...reader, async code() { return '0x'; }})).rejects.toMatchObject({message:`test-dao missing code at ${m.contracts.DecisionVoting!.address}.`}); });
  it('refuses a changed app implementation', async () => { await expect(verifyTestDaoManifest(m, {...reader, async getApp() { return `0x${'1'.repeat(40)}`; }})).rejects.toMatchObject({message:'Proxy implementation mismatch for DecisionVoting.'}); });
  it('refuses an unlisted current arbitrator', async () => { await expect(verifyTestDaoManifest(m, {...reader, async currentAgreementArbitrator() { return `0x${'1'.repeat(40)}`; }})).rejects.toMatchObject({message:'test-dao Agreement arbitrator mismatch.'}); });
  it('refuses production targets even when labelled test-dao', async () => {
    const invalid = structuredClone(m); invalid.contracts.DecisionVoting!.address = ONEHIVE.DISPUTABLE_VOTING;
    await expect(verifyTestDaoManifest(invalid, reader)).rejects.toMatchObject({message:'Production contract cannot be bound as test-dao.'});
  });
  it('refuses mismatched proxy kernel and app ID', async () => {
    const wrongAddress = `0x${'1'.repeat(40)}` as Address, wrongHash = `0x${'1'.repeat(64)}` as Hex;
    await expect(verifyTestDaoManifest(m, {...reader, async getProxyKernel() { return wrongAddress; }})).rejects.toMatchObject({message:'Proxy binding mismatch for DecisionVoting.'});
    await expect(verifyTestDaoManifest(m, {...reader, async getProxyAppId() { return wrongHash; }})).rejects.toMatchObject({message:'Proxy binding mismatch for DecisionVoting.'});
  });
  it('refuses missing proxy pins and duplicate contract targets', async () => {
    const missing = structuredClone(m); delete missing.contracts.DecisionVoting!.proxy;
    await expect(verifyTestDaoManifest(missing, reader)).rejects.toMatchObject({message:'Missing proxy pin for DecisionVoting.'});
    const duplicate = structuredClone(m); duplicate.contracts.ConvictionVoting!.address = duplicate.contracts.DecisionVoting!.address;
    await expect(verifyTestDaoManifest(duplicate, reader)).rejects.toMatchObject({message:'Duplicate deployment target.'});
  });
  it('refuses a changed UUPS implementation', async () => {
    await expect(verifyTestDaoManifest(m, {...reader, async getUupsImplementation() { return `0x${'1'.repeat(40)}` as Address; }})).rejects.toMatchObject({message:'Proxy implementation mismatch for DisputeKit.'});
  });
  it('refuses a missing required contract, mismatched kernels and adapter', async () => {
    const missing = structuredClone(m); delete missing.contracts.Honey;
    await expect(verifyTestDaoManifest(missing, reader)).rejects.toMatchObject({message:'test-dao missing required contract Honey.'});
    const different = structuredClone(m); different.contracts.DecisionVoting!.proxy!.kernel = `0x${'1'.repeat(40)}`;
    await expect(verifyTestDaoManifest(different, reader)).rejects.toMatchObject({message:'test-dao proxy kernels must match.'});
    const adapter = structuredClone(m); adapter.agreementAdapter = `0x${'1'.repeat(40)}`;
    await expect(verifyTestDaoManifest(adapter, reader)).rejects.toMatchObject({message:'test-dao Agreement adapter must be a listed arbitrator.'});
  });
  it('refuses an empty token list', async () => { await expect(verifyTestDaoManifest({...m, tokens:{}}, reader)).rejects.toMatchObject({message:'test-dao token list must include Honey.'}); });
  it('refuses invalid source and court fields', async () => {
    const invalid = structuredClone(m); invalid.court.adapterFromBlock = m.sourceBlock.blockNumber + 1;
    await expect(verifyTestDaoManifest(invalid, reader)).rejects.toMatchObject({message:'test-dao source block and court configuration are invalid.'});
  });
  it('refuses malformed source hashes, token addresses and an empty arbitrator list', () => {
    const badHash = structuredClone(m); badHash.sourceBlock.blockHash = '0x00';
    try { parseTestDaoManifest(badHash); throw Error('accepted'); } catch (e) { expect((e as Error).message).toBe('Invalid test-dao manifest: sourceBlock.blockHash: Invalid string: must match pattern /^0x[0-9a-fA-F]{64}$/'); }
    const badToken = structuredClone(m); badToken.tokens.FAKE = `0x${'0'.repeat(40)}`;
    expect(() => parseTestDaoManifest(badToken)).toThrow('Invalid test-dao manifest: tokens.FAKE: expected a nonzero address');
    const empty = structuredClone(m); empty.agreementArbitrators = [];
    try { parseTestDaoManifest(empty); throw Error('accepted'); } catch (e) { expect((e as Error).message).toBe('Invalid test-dao manifest: agreementArbitrators: Too small: expected array to have >=1 items'); }
  });
  it('refuses an invalid manifest', async () => { const value = JSON.parse(await readFile(fixture, 'utf8')); value.chainId = 31337; expect(() => parseTestDaoManifest(value)).toThrow('Invalid test-dao manifest: chainId: Invalid input: expected 100'); });
});
