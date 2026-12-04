import { readFile } from 'node:fs/promises';
import { LOCAL_FORK_SOURCE } from '../src/deployments.js';
import { describe, expect, it } from 'vitest';
import { parseManifest, validateFork, matchesAdapterEvent } from '../src/manifest.js';

const fixture = new URL('./fixtures/manifest.synthetic.json', import.meta.url);
const loadFixture = async () => parseManifest(JSON.parse(await readFile(fixture, 'utf8')));
describe('synthetic manifest', () => {
  it('parses the fixture without treating dispute zero as missing', async () => {
    const manifest = await loadFixture() as import('../src/manifest.js').FullManifest;
    expect(manifest.seed.linkedCase.coreDisputeId).toBe(0);
  });
  it('refuses to bind a fixture before making RPC calls', async () => {
    await expect(validateFork(await loadFixture() as import('../src/manifest.js').FullManifest, () => { throw Error('transport unexpectedly used'); })).rejects.toThrow('loader-fixture cannot bind to an RPC');
  });
});

describe('manifest schema refusals', () => {
  it.each([
    ['schemaVersion', 2, 'schemaVersion'], ['kind', 'production', 'kind'], ['chainId', -1, 'chainId'],
    ['rpcUrl', 'not a URL', 'rpcUrl'], ['sourceFork.blockHash', '0x00', 'sourceFork.blockHash'],
    ['seedCheckpoint.timestamp', -1, 'seedCheckpoint.timestamp'], ['contracts.Kernel', '0x00', 'contracts.Kernel'],
    ['court.adapterFromBlock', -1, 'court.adapterFromBlock'], ['seed.linkedCase.coreDisputeId', -1, 'seed.linkedCase.coreDisputeId'],
    ['seed.convictionProposalIds', ['21'], 'seed.convictionProposalIds.0'], ['actors.proposer', '0x00', 'actors.proposer'],
  ])('rejects invalid %s with a field-specific error', async (path, value, field) => {
    const { parseManifest } = await import('../src/manifest.js');
    const data: any = structuredClone(await loadFixture() as import('../src/manifest.js').FullManifest);
    const parts = path.split('.'); let target = data;
    for (const part of parts.slice(0, -1)) target = target[part];
    target[parts.at(-1)!] = value;
    expect(() => parseManifest(data)).toThrow(`Invalid manifest: ${field}:`);
  });
});

describe('fork verification', () => {
  async function setup() {
    const m = { ...await loadFixture() as import('../src/manifest.js').FullManifest, kind: 'local-fork' as const, sourceFork: { chainId: 100, blockNumber: Number(LOCAL_FORK_SOURCE.blockNumber), blockHash: LOCAL_FORK_SOURCE.blockHash } };
    const seen: bigint[] = [];
    const client = { chainId: async () => m.chainId, blockHash: async (b: bigint) => { seen.push(b); return m.seedCheckpoint.blockHash; },
      code: async (_: `0x${string}`, b: bigint) => { seen.push(b); return '0x01'; },
      kit: async (_: `0x${string}`, id: bigint, b: bigint) => { expect(id).toBe(0n); seen.push(b); return m.contracts.DisputeKit; } };
    return { m, client, seen };
  }
  it('checks code and kit at the checkpoint', async () => {
    const {m,client,seen} = await setup();
    expect(await validateFork(m, () => client)).toEqual({appealKit:m.contracts.DisputeKit,warnings:[]});
    expect(seen).toHaveLength(12); expect(seen.every(b => b === BigInt(m.seedCheckpoint.blockNumber))).toBe(true);
  });
  it('refuses non-loopback before creating a client', async () => {
    const {m} = await setup(); m.rpcUrl = 'https://example.com';
    await expect(validateFork(m, () => { throw Error('called'); })).rejects.toThrow('local-fork rpcUrl must be a loopback HTTP(S) URL');
  });
  it('refuses wrong chain, checkpoint and missing code', async () => {
    const {m,client} = await setup();
    await expect(validateFork(m, () => ({...client,chainId:async()=>1}))).rejects.toThrow('local-fork chain ID mismatch');
    await expect(validateFork(m, () => ({...client,blockHash:async()=>null}))).rejects.toThrow('local-fork seed checkpoint hash mismatch');
    await expect(validateFork(m, () => ({...client,code:async()=>undefined}))).rejects.toThrow('local-fork missing code at Kernel');
  });
  it('leaves an unconfirmed kit disabled', async () => {
    const {m,client} = await setup();
    const result = await validateFork(m, () => ({...client,kit:async()=>undefined}));
    expect(result).toEqual({warnings:['DisputeKit is unverified for the linked case; appeal kit is disabled']});
  });
});

it('rejects every missing contract and malformed actor', async () => {
  const { parseManifest } = await import('../src/manifest.js'); const m = await loadFixture() as import('../src/manifest.js').FullManifest;
  for (const key of Object.keys(m.contracts)) {
    const copy: any = structuredClone(m); delete copy.contracts[key];
    expect(() => parseManifest(copy)).toThrow(`Invalid manifest: contracts.${key}:`);
  }
  for (const key of Object.keys(m.actors)) {
    const copy: any = structuredClone(m); copy.actors[key] = '0x0000000000000000000000000000000000000000';
    expect(() => parseManifest(copy)).toThrow(`Invalid manifest: actors.${key}:`);
  }
});
it('reports which required supplied address has no code', async () => {
  const m = {...await loadFixture() as import('../src/manifest.js').FullManifest,kind:'local-fork' as const, sourceFork: { chainId: 100, blockNumber: Number(LOCAL_FORK_SOURCE.blockNumber), blockHash: LOCAL_FORK_SOURCE.blockHash }};
  for (const [name,address] of Object.entries(m.contracts)) {
    const client = {chainId:async()=>m.chainId,blockHash:async()=>m.seedCheckpoint.blockHash,
      code:async(a: `0x${string}`)=>a === address ? '0x' : '0x01',kit:async()=>undefined};
    await expect(validateFork(m,()=>client)).rejects.toThrow(`local-fork missing code at ${name}`);
  }
});
it('reports an unverified kit on lookup failure', async () => {
  const m = {...await loadFixture() as import('../src/manifest.js').FullManifest,kind:'local-fork' as const, sourceFork: { chainId: 100, blockNumber: Number(LOCAL_FORK_SOURCE.blockNumber), blockHash: LOCAL_FORK_SOURCE.blockHash }};
  const client = {chainId:async()=>m.chainId,blockHash:async()=>m.seedCheckpoint.blockHash,code:async()=> '0x01',kit:async()=>{throw Error('no kit');}};
  expect((await validateFork(m,()=>client)).warnings).toEqual(['DisputeKit is unverified for the linked case; appeal kit is disabled']);
});

it('validates the narrow checkpoint separately from the full manifest and verifies its adapter event', async () => {
  const { parseManifest } = await import('../src/manifest.js');
  const full = await loadFixture() as import('../src/manifest.js').FullManifest;
  const { OptimisticIdentityRegistry, IdentityRegistryEligibility, DemoHoney, ...common } = full.contracts;
  const { identityApplicationIds, ...seed } = full.seed;
  const checkpoint = parseManifest({ ...full, kind: 'fork-read-checkpoint', contracts: {...common, ForkHoney: DemoHoney}, seed: {...seed, decisionVoteIds: []},
    actors: {proposer: full.actors.proposer, challenger: full.actors.challenger},
    adapterEvent: {transactionHash: full.seedCheckpoint.blockHash, blockHash: full.seedCheckpoint.blockHash, logIndex: 8} });
  expect(checkpoint.kind).toBe('fork-read-checkpoint');
  expect(checkpoint.contracts).not.toHaveProperty('OptimisticIdentityRegistry');
  expect(() => parseManifest({...checkpoint, kind:'local-fork'})).toThrow('Invalid manifest:');
  const client = { chainId:async()=>checkpoint.chainId, blockHash:async()=>checkpoint.seedCheckpoint.blockHash,
    code:async()=> '0x01', kit:async()=>undefined, event:async()=>true };
  await expect(validateFork(checkpoint,()=>client)).resolves.toBeDefined();
  await expect(validateFork(checkpoint,()=>({...client,event:async()=>false}))).rejects.toThrow('adapter event missing or dispute IDs mismatch');
});

it('rejects a receipt event for another adapter case despite matching its position', async () => {
  const { encodeEventTopics, encodeAbiParameters, parseAbiItem } = await import('viem');
  const abi = parseAbiItem('event DisputeCreated(uint256 indexed disputeId, uint256 indexed coreId, bytes metadata)');
  const adapter = '0x0000000000000000000000000000000000000005';
  const hash = `0x${'ab'.repeat(32)}` as const;
  const event = {transactionHash:hash, blockHash:hash, logIndex:8};
  const log = {...event, address:adapter, data:encodeAbiParameters([{type:'bytes'}], ['0x']),
    topics:encodeEventTopics({abi:[abi],eventName:'DisputeCreated',args:{disputeId:123n,coreId:4n}}) as `0x${string}`[]};
  expect(matchesAdapterEvent(log,adapter,event,123n,4n)).toBe(true);
  expect(matchesAdapterEvent(log,adapter,event,124n,4n)).toBe(false);
  expect(matchesAdapterEvent(log,adapter,event,123n,5n)).toBe(false);
  const { parseManifest } = await import('../src/manifest.js');
  const full = await loadFixture() as import('../src/manifest.js').FullManifest;
  const { OptimisticIdentityRegistry, IdentityRegistryEligibility, DemoHoney, ...contracts } = full.contracts;
  const { identityApplicationIds, ...seed } = full.seed;
  const checkpoint = parseManifest({...full,kind:'fork-read-checkpoint',contracts:{...contracts,KlerosAgreementAdapter:adapter,ForkHoney:DemoHoney},
    seed:{...seed,linkedCase:{...seed.linkedCase,coreDisputeId:5}},adapterEvent:event});
  const client = {chainId:async()=>checkpoint.chainId,blockHash:async()=>checkpoint.seedCheckpoint.blockHash,
    code:async()=> '0x01',kit:async()=>undefined,
    event:async(address: `0x${string}`, target: typeof event, _from: bigint, _to: bigint, coreId: bigint) =>
      matchesAdapterEvent(log,address,target,123n,coreId)};
  await expect(validateFork(checkpoint,()=>client)).rejects.toThrow('adapter event missing or dispute IDs mismatch');
});
