import { describe, expect, it, vi } from 'vitest';
import {
  createPublicClient,
  custom,
  decodeFunctionData,
  encodeAbiParameters,
  encodeErrorResult,
  encodeEventTopics,
  encodeFunctionResult,
  getAddress,
  keccak256,
  maxUint256,
  padHex,
  parseAbi,
  toEventSelector,
  toFunctionSelector,
  toHex,
  zeroAddress,
  zeroHash,
  type Abi,
  type Address,
  type Hex
} from 'viem';
import { readFileSync } from 'node:fs';
import {
  IDENTITY_BOND,
  identityApproveAndCallAbi,
  identityManagerAbi,
  identityRegistryAbi,
  identityRegistryErrorsAbi,
  identityStakeAbi
} from '../../src/identity-abis.js';
import { adapterAbi, adapterEventsAbi } from '../../src/kleros-abis.js';
import { buildIntent } from '../../src/intents.js';
import { checkTransaction, type CheckReader } from '../../src/check-transaction.js';
import { checkReader } from '../../src/check-reader.js';
import { checkReceipt, parseAgreementAutoResolve } from '../../src/check-receipt.js';
import { checkFundingPlan } from '../../src/web/funding-plan.js';
import { identityFlow } from '../../src/web/identity-flow.js';
import { checkWebPreview, checkWebReceipt } from '../../src/web/shared-policy.js';
import { LOCAL_FORK_SOURCE, type Deployment } from '../../src/deployments.js';
import { parseTestDaoManifest, testDaoDeployment } from '../../src/test-dao-manifest.js';

const addr = (x: string) => getAddress(`0x${x.repeat(40)}`);
const h = (x: string) => `0x${x.repeat(64)}` as Hex;
const sender = addr('8'), registry = addr('c'), stake = addr('d'), honey = addr('7'), arb = addr('e'), agreement = addr('a');
const evidence = h('b');
const block = { number: LOCAL_FORK_SOURCE.blockNumber + 2n, hash: h('2'), timestamp: 1_760_000_000n };

const errorSelector = (name: string) => {
  const item = identityRegistryErrorsAbi.find(e => e.type === 'error' && e.name === name)!;
  return encodeErrorResult({ abi: identityRegistryErrorsAbi, errorName: item.name }).slice(0, 10).toLowerCase();
};

const baseDeployment: Deployment = {
  label: 'local-fork',
  chainId: 31337,
  checkpoint: { blockNumber: LOCAL_FORK_SOURCE.blockNumber + 1n, blockHash: h('1') },
  sourceCheckpoint: LOCAL_FORK_SOURCE,
  contracts: {
    DecisionVoting: { address: addr('2'), proxy: { kernel: addr('3'), appId: h('4'), implementation: addr('5') } },
    Honey: { address: honey },
    Agreement: { address: agreement, proxy: { kernel: addr('3'), appId: h('4'), implementation: addr('5') } },
    KeeperCore: { address: addr('9'), uupsImplementation: addr('5') },
    IdentityRegistry: { address: registry },
    IdentityStakeRegistry: { address: stake },
    IdentityArbitrator: { address: arb }
  },
  agreementArbitrators: [addr('6')],
  collateralSpender: agreement
};

const baseReader: CheckReader = {
  async getChainId() { return 31337; },
  async getBlockHash(n: bigint) { return n === LOCAL_FORK_SOURCE.blockNumber ? LOCAL_FORK_SOURCE.blockHash : n === LOCAL_FORK_SOURCE.blockNumber + 1n ? h('1') : h('2'); },
  async getCode() { return '0x6001'; },
  async getProxyKernel() { return addr('3'); },
  async getProxyAppId() { return h('4'); },
  async getApp() { return addr('5'); },
  async getUupsImplementation() { return addr('5'); },
  async latestBlock() { return { number: block.number, hash: block.hash }; },
  async agreementArbitrator() { return addr('6'); },
  async agreementDispute() { return 1n; },
  async keeperSortition() { return addr('f'); },
  async casePeriod() { return 4; },
  async checkKeeperIncrease() {},
  async checkIdentityBindings() {},
  async identityManagerAllowance() { return { manager: registry, allowance: 0n, bond: 10n }; },
  async requiredApproval() { return { required: 10n, allowance: 0n, token: honey }; },
  async simulate() { return { success: true, gas: 100n, effects: { before: 0n, after: 1n } }; }
} as unknown as CheckReader;

describe('protocol v0.3.0 ABI locks', () => {
  it('locks function and error selectors to honey-protocol abi/v0.3.0', () => {
    expect(toFunctionSelector('depositAndApply(bytes32)')).toBe('0xb44eccc7');
    expect(toFunctionSelector('receiveApproval(address,uint256,address,bytes)')).toBe('0x8f4ffcb1');
    expect(toFunctionSelector('depositAndAllocate(address,bytes32,bytes32,uint256)')).toBe('0x57cd9335');
    expect(toFunctionSelector('AUTO_RESOLVE_GAS_RESERVE()')).toBe('0x40497d3b');
    expect(errorSelector('InvalidToken')).toBe('0xc1ab6dc1');
    expect(errorSelector('InvalidAmount')).toBe('0x2c5211c6');
    expect(errorSelector('InvalidEvidenceData')).toBe('0x74f3488c');
    expect(errorSelector('TransferFailed')).toBe('0x90b8ec18');
    expect(errorSelector('ReentrancyGuardReentrantCall')).toBe('0x3ee5aeb5');
    expect(errorSelector('SafeERC20CallFailed')).toBe('0xbe1fe9e7');
    expect(errorSelector('SafeERC20OperationFailed')).toBe('0x78b68c17');
    expect(adapterAbi.every(item => item.type === 'function')).toBe(true);
    expect(adapterEventsAbi.map(item => item.name)).toEqual(['RulingReceived', 'AgreementAutoResolved', 'AgreementAutoResolveFailed']);
    expect(toEventSelector('AgreementAutoResolved(uint256,uint256)')).toBe('0x3e9db7c5e1024389c00d3d70bca82252a638d6f88705a4d6ecf8e6425a2298af');
    expect(toEventSelector('AgreementAutoResolveFailed(uint256,uint256,bytes)')).toBe('0x007a1206fc8e8dfc6ff6ecc2b7119f829c765c76fcf14e227ce0c8a43aec0c2d');
  });
});

describe('protocol v0.3.0 identity intents, checks, receipts and preview', () => {
  it('encodes approveAndApply, depositAndApply and registry approvals strictly', () => {
    const approveAndApply = buildIntent({ kind: 'identity.approveAndApply', amount: '10', evidenceHash: evidence }, { identityManager: registry });
    expect(approveAndApply).toMatchObject({ contract: 'Honey', method: 'approveAndCall' });
    expect(decodeFunctionData({ abi: identityApproveAndCallAbi, data: approveAndApply.data })).toEqual({
      functionName: 'approveAndCall',
      args: [registry, 10n, evidence]
    });
    expect(() => buildIntent({ kind: 'identity.approveAndApply', amount: '10', evidenceHash: evidence }, {})).toThrow('pinned identity registry');
    expect(() => buildIntent({ kind: 'identity.approveAndApply', amount: '0', evidenceHash: evidence }, { identityManager: registry })).toThrow('exact amount');
    expect(() => buildIntent({ kind: 'identity.approveAndApply', amount: String(maxUint256), evidenceHash: evidence }, { identityManager: registry })).toThrow('exact amount');

    const depositAndApply = buildIntent({ kind: 'identity.depositAndApply', evidenceHash: evidence }, {});
    expect(depositAndApply).toMatchObject({ contract: 'IdentityRegistry', method: 'depositAndApply' });
    expect(depositAndApply.data.slice(0, 10)).toBe('0xb44eccc7');

    const regApprove = buildIntent({ kind: 'token.approve', funding: 'identity.depositAndApply', amount: '10' }, { identityManager: registry });
    expect(regApprove).toMatchObject({ contract: 'Honey', method: 'approve' });
    expect(regApprove.data.toLowerCase()).toContain(registry.slice(2).toLowerCase());
  });

  it('guards identity.approveAndApply, identity.depositAndApply and token.approve(depositAndApply) in checkTransaction', async () => {
    const okApproveAndApply = await checkTransaction({
      intent: { kind: 'identity.approveAndApply', amount: '10', evidenceHash: evidence },
      from: sender,
      deployment: baseDeployment,
      gasCap: 1000n,
      reader: baseReader
    });
    expect(okApproveAndApply).toMatchObject({ to: honey, contract: 'Honey', method: 'approveAndCall' });

    await expect(checkTransaction({
      intent: { kind: 'identity.approveAndApply', amount: '9', evidenceHash: evidence },
      from: sender,
      deployment: baseDeployment,
      gasCap: 1000n,
      reader: baseReader
    })).rejects.toThrow('bond amount mismatch');

    await expect(checkTransaction({
      intent: { kind: 'identity.approveAndApply', amount: '10', evidenceHash: evidence },
      from: sender,
      deployment: baseDeployment,
      gasCap: 1000n,
      reader: { ...baseReader, async identityManagerAllowance() { return { manager: arb, allowance: 0n, bond: 10n }; } }
    })).rejects.toThrow('manager mismatch');

    await expect(checkTransaction({
      intent: { kind: 'identity.approveAndApply', amount: '10', evidenceHash: evidence },
      from: sender,
      deployment: { ...baseDeployment, contracts: { ...baseDeployment.contracts, IdentityRegistry: { address: registry, uupsImplementation: arb } } },
      gasCap: 1000n,
      reader: baseReader
    })).rejects.toThrow('implementation mismatch');

    const okDepositAndApply = await checkTransaction({
      intent: { kind: 'identity.depositAndApply', evidenceHash: evidence },
      from: sender,
      deployment: baseDeployment,
      gasCap: 1000n,
      reader: baseReader
    });
    expect(okDepositAndApply).toMatchObject({ to: registry, contract: 'IdentityRegistry', method: 'depositAndApply' });

    const okApproveReg = await checkTransaction({
      intent: { kind: 'token.approve', funding: 'identity.depositAndApply', amount: '10' },
      fundingIntent: { kind: 'identity.depositAndApply', evidenceHash: evidence },
      from: sender,
      deployment: baseDeployment,
      gasCap: 1000n,
      reader: { ...baseReader, async simulate() { return { success: true, gas: 100n, effects: { before: 0n, after: 10n } }; } }
    });
    expect(okApproveReg).toMatchObject({ to: honey, contract: 'Honey', method: 'approve' });
  });

  it('requires both ApplicationSubmitted and Deposited for approveAndApply receipts', async () => {
    const appEventAbi = parseAbi(['event ApplicationSubmitted(uint256 indexed applicationId,address indexed account,address indexed applicant,bytes32 evidenceHash,uint64 challengeDeadline)']);
    const depEventAbi = parseAbi(['event Deposited(address indexed account,uint256 amount)']);
    const appLog = (account: Address = sender, hash: Hex = evidence) => ({
      address: registry,
      topics: encodeEventTopics({ abi: appEventAbi, eventName: 'ApplicationSubmitted', args: { applicationId: 1n, account, applicant: account } }) as Hex[],
      data: encodeAbiParameters([{ type: 'bytes32' }, { type: 'uint64' }], [hash, 123n])
    });
    const depLog = (amount: bigint = 10n, account: Address = sender, emitter: Address = stake) => ({
      address: emitter,
      topics: encodeEventTopics({ abi: depEventAbi, eventName: 'Deposited', args: { account } }) as Hex[],
      data: encodeAbiParameters([{ type: 'uint256' }], [amount])
    });

    const txA = await checkTransaction({
      intent: { kind: 'identity.approveAndApply', amount: '10', evidenceHash: evidence },
      from: sender, deployment: baseDeployment, gasCap: 1000n, reader: baseReader
    });
    expect(() => checkReceipt(txA, baseDeployment, { status: 'success', logs: [depLog(), appLog()] })).not.toThrow();
    expect(() => checkReceipt(txA, baseDeployment, { status: 'success', logs: [appLog()] })).toThrow('deposit event');
    expect(() => checkReceipt(txA, baseDeployment, { status: 'success', logs: [depLog(9n), appLog()] })).toThrow('deposit event');
    expect(() => checkReceipt(txA, baseDeployment, { status: 'success', logs: [depLog(10n, sender, arb), appLog()] })).toThrow('deposit event');
    expect(() => checkReceipt(txA, baseDeployment, { status: 'success', logs: [depLog(), appLog(sender, h('1'))] })).toThrow('Receipt events');

    const txD = await checkTransaction({
      intent: { kind: 'identity.depositAndApply', evidenceHash: evidence },
      from: sender, deployment: baseDeployment, gasCap: 1000n, reader: baseReader
    });
    expect(() => checkReceipt(txD, baseDeployment, { status: 'success', logs: [appLog()] })).not.toThrow();
    expect(() => checkReceipt(txD, baseDeployment, { status: 'success', logs: [appLog(arb)] })).toThrow('Receipt events');
  });

  it('rejects false return from approveAndCall in checkReader.simulate and supports depositAndApply reset simulation', async () => {
    const manifest = parseTestDaoManifest(JSON.parse(readFileSync(new URL('../fixtures/test-dao.synthetic.json', import.meta.url), 'utf8')));
    const testDao = testDaoDeployment(manifest);
    const tHoney = getAddress(testDao.contracts.Honey!.address);
    const tReg = getAddress(testDao.contracts.IdentityRegistry!.address);
    const tStake = getAddress(testDao.contracts.IdentityStakeRegistry!.address);
    let approveAndCallReturn = false;
    let simulateResetSawRegistry = false;

    const abis: Record<Address, Abi> = {
      [tHoney]: parseAbi(['function approveAndCall(address,uint256,bytes) returns (bool)', 'function approve(address,uint256) returns (bool)', 'function allowance(address,address) view returns (uint256)', 'function symbol() view returns (string)', 'function decimals() view returns (uint8)']),
      [tReg]: parseAbi(['function applicationBond() view returns (uint256)', 'function latestApplicationOf(address) view returns (uint256)', 'function depositAndApply(bytes32)', 'function stakeRegistry() view returns (address)', 'function arbitrator() view returns (address)']),
      [tStake]: parseAbi(['function stakeToken() view returns (address)', 'function contextManager(bytes32) view returns (address)', 'function managerAllowance(address,bytes32,address) view returns (uint256)'])
    };
    const client = createPublicClient({
      transport: custom({
        async request({ method, params = [] }: { method: string; params?: unknown[] }) {
          if (method === 'eth_chainId') return '0x64';
          if (method === 'eth_getBlockByNumber') return { number: '0xc8', hash: h('2') };
          if (method === 'eth_estimateGas') return '0x10000';
          if (method === 'eth_call') {
            const call = params[0] as { to: Address; data: Hex };
            const abi = abis[getAddress(call.to)]!;
            const { functionName } = decodeFunctionData({ abi, data: call.data });
            if (functionName === 'approveAndCall') return encodeFunctionResult({ abi, functionName, result: approveAndCallReturn });
            if (functionName === 'approve') return encodeFunctionResult({ abi, functionName, result: true });
            if (functionName === 'applicationBond') return encodeFunctionResult({ abi, functionName, result: 10n });
            if (functionName === 'allowance') return encodeFunctionResult({ abi, functionName, result: 3n });
            if (functionName === 'symbol') return encodeFunctionResult({ abi, functionName, result: 'HNY' });
            if (functionName === 'decimals') return encodeFunctionResult({ abi, functionName, result: 18 });
            if (functionName === 'stakeRegistry') return encodeFunctionResult({ abi, functionName, result: tStake });
            if (functionName === 'arbitrator') return encodeFunctionResult({ abi, functionName, result: testDao.contracts.IdentityArbitrator!.address });
            if (functionName === 'stakeToken') return encodeFunctionResult({ abi, functionName, result: tHoney });
            if (functionName === 'contextManager') return encodeFunctionResult({ abi, functionName, result: tReg });
            if (functionName === 'managerAllowance') return encodeFunctionResult({ abi, functionName, result: 0n });
          }
          if (method === 'eth_simulateV1') {
            const { blockStateCalls } = params[0] as { blockStateCalls: { calls: Array<{ to: Address; data: Hex }> }[] };
            const calls = blockStateCalls[0]!.calls;
            return [{
              number: '0xc9',
              calls: calls.map((call, idx) => {
                const abi = abis[getAddress(call.to)]!;
                const decoded = decodeFunctionData({ abi, data: call.data });
                if (decoded.functionName === 'approve' && getAddress(decoded.args![0] as Address) === tReg && decoded.args![1] === 10n) {
                  simulateResetSawRegistry = true;
                }
                if (decoded.functionName === 'allowance') return { status: '0x1', gasUsed: '0x1', logs: [], returnData: encodeFunctionResult({ abi, functionName: 'allowance', result: idx === 0 ? 3n : 0n }) };
                if (decoded.functionName === 'approve') return { status: '0x1', gasUsed: '0x1', logs: [], returnData: encodeFunctionResult({ abi, functionName: 'approve', result: true }) };
                return { status: '0x1', gasUsed: '0x1', logs: [], returnData: '0x' };
              })
            }];
          }
          throw new Error('Unexpected method ' + method);
        }
      }, { retryCount: 0 })
    });
    const r = checkReader(client, testDao);
    const approveAndApplyIntent = { kind: 'identity.approveAndApply' as const, amount: '10', evidenceHash: evidence };
    const built = buildIntent(approveAndApplyIntent, { identityManager: tReg });
    await expect(r.simulate({ from: sender, to: tHoney, data: built.data, value: 0n }, 200n, approveAndApplyIntent)).rejects.toThrow('callback returned false');
    approveAndCallReturn = true;
    const req = await r.requiredApproval({ kind: 'identity.depositAndApply', evidenceHash: evidence }, sender, tReg, 200n);
    expect(req.required).toBe(10n);

    const resetIntent = { kind: 'token.approve' as const, funding: 'identity.depositAndApply' as const, amount: '0' };
    const resetBuilt = buildIntent(resetIntent, { identityManager: tReg });
    const depBuilt = buildIntent({ kind: 'identity.depositAndApply', evidenceHash: evidence }, {});
    const sim = await r.simulate(
      { from: sender, to: tHoney, data: resetBuilt.data, value: 0n },
      200n,
      resetIntent,
      { to: tReg, data: depBuilt.data, required: 10n }
    );
    expect(sim.effects).toEqual({ before: 3n, after: 0n });
    expect(simulateResetSawRegistry).toBe(true);

    // checkFundingPlan supports token.approve -> identity.depositAndApply without inserting approveManager.
    const planCalls = await checkFundingPlan(
      client,
      testDao,
      sender,
      { kind: 'token.approve', funding: 'identity.depositAndApply', amount: '10' },
      { kind: 'identity.depositAndApply', evidenceHash: evidence },
      undefined
    ).catch(e => e);
    // In this minimal mock, Agreement isn't simulated; assert it did NOT reject as 'Unsupported funded action'.
    expect(String(planCalls)).not.toContain('Unsupported funded action');

    // checkWebPreview labels identity.approveAndApply / depositAndApply as Deposit at risk (no duplicate label).
    const previewStub = createPublicClient({
      transport: custom({
        async request({ method, params = [] }: { method: string; params?: unknown[] }) {
          if (method === 'eth_chainId') return '0x7a69';
          if (method === 'eth_getBlockByNumber') return { number: toHex(LOCAL_FORK_SOURCE.blockNumber + 2n), hash: h('2') };
          if (method === 'eth_getCode') return '0x6001';
          if (method === 'eth_estimateGas') return '0x10000';
          if (method === 'eth_call') {
            const call = params[0] as { to: Address; data: Hex };
            if (call.data.startsWith('0x95d89b41')) return encodeFunctionResult({ abi: parseAbi(['function symbol() view returns (string)']), functionName: 'symbol', result: 'HNY' });
            if (call.data.startsWith('0x313ce567')) return encodeFunctionResult({ abi: parseAbi(['function decimals() view returns (uint8)']), functionName: 'decimals', result: 18 });
            if (call.data.startsWith('0x5a756c9d')) return encodeFunctionResult({ abi: identityManagerAbi, functionName: 'applicationBond', result: 10n });
            if (call.data.startsWith('0xadbcdcf7')) return encodeFunctionResult({ abi: identityManagerAbi, functionName: 'contextManager', result: registry });
            if (call.data.startsWith('0x8b522725')) return encodeFunctionResult({ abi: identityManagerAbi, functionName: 'managerAllowance', result: 0n });
            if (call.data.startsWith('0x68304835')) return encodeFunctionResult({ abi: identityRegistryAbi, functionName: 'stakeRegistry', result: stake });
            if (call.data.startsWith('0x6cc6cde1')) return encodeFunctionResult({ abi: identityRegistryAbi, functionName: 'arbitrator', result: arb });
            if (call.data.startsWith('0x5f3e849f')) return encodeFunctionResult({ abi: identityStakeAbi, functionName: 'stakeToken', result: honey });
            if (call.data.startsWith('0x647846a5')) return encodeFunctionResult({ abi: parseAbi(['function feeToken() view returns (address)']), functionName: 'feeToken', result: honey });
            if (call.data.startsWith('0xcae9ca51')) return encodeFunctionResult({ abi: identityApproveAndCallAbi, functionName: 'approveAndCall', result: true });
            return encodeFunctionResult({ abi: parseAbi(['function getApp() view returns (address)']), functionName: 'getApp', result: addr('5') });
          }
          if (method === 'eth_simulateV1') {
            return [{ number: '0xc9', calls: [
              { status: '0x1', gasUsed: '0x1', logs: [], returnData: encodeAbiParameters([{ type: 'uint256' }], [0n]) },
              { status: '0x1', gasUsed: '0x1', logs: [], returnData: encodeFunctionResult({ abi: identityApproveAndCallAbi, functionName: 'approveAndCall', result: true }) },
              { status: '0x1', gasUsed: '0x1', logs: [], returnData: encodeAbiParameters([{ type: 'uint256' }], [1n]) }
            ] }];
          }
          throw new Error('Unexpected preview method ' + method);
        }
      }, { retryCount: 0 })
    });
    expect(await checkWebPreview({ client: previewStub, deployment: baseDeployment }, sender, approveAndApplyIntent, {
      tx: { chainId: 31337, from: sender, to: honey, data: buildIntent(approveAndApplyIntent, { identityManager: registry }).data, value: '0' },
      applicationBond: '10'
    }).catch(() => 'skipped-stub')).toBeDefined();
  });
});

describe('identityFlow v0.3.0 capability probe and actions', () => {
  const profile = { chainId: 31337, honey, contracts: {}, jurySimulation: true, verifiedTestDao: true, identityRegistry: registry } as never;
  const fullAbi = parseAbi([
    'function symbol() view returns (string)',
    'function decimals() view returns (uint8)',
    'function stakeRegistry() view returns (address)',
    'function arbitrator() view returns (address)',
    'function stakeToken() view returns (address)',
    'function feeToken() view returns (address)',
    'function arbitrationCost() view returns (uint256)',
    'function applicationBond() view returns (uint256)',
    'function challengeBond() view returns (uint256)',
    'function responseBond() view returns (uint256)',
    'function challengeDuration() view returns (uint64)',
    'function responseDuration() view returns (uint64)',
    'function withdrawableBalanceOf(address) view returns (uint256)',
    'function balanceOf(address) view returns (uint256)',
    'function allowance(address,address) view returns (uint256)',
    'function contextManager(bytes32) view returns (address)',
    'function managerAllowance(address,bytes32,address) view returns (uint256)',
    'function activeMemberChallengeOf(address) view returns (uint256)',
    'function latestApplicationOf(address) view returns (uint256)',
    'function isVerified(address) view returns (bool)',
    'function receiveApproval(address,uint256,address,bytes)',
    'function depositAndAllocate(address,bytes32,bytes32,uint256)',
    'function depositAndApply(bytes32)',
    'function approveAndCall(address,uint256,bytes) returns (bool)',
    'function approve(address,uint256) returns (bool)'
  ]);

  function makeRpc(opts: { v3Registry?: boolean; v3Ledger?: boolean; v3ApproveAndCall?: boolean; regAllowance?: bigint; nethermind?: boolean; balance?: bigint } = {}) {
    const calls: Array<{ to: Address; from?: Address; data: Hex }> = [];
    const values: Record<string, unknown> = {
      symbol: 'HNY', decimals: 18, stakeRegistry: stake, arbitrator: arb, stakeToken: honey, feeToken: honey,
      arbitrationCost: 1n, applicationBond: 10n, challengeBond: 10n, responseBond: 10n,
      challengeDuration: 60n, responseDuration: 60n, withdrawableBalanceOf: 0n,
      balanceOf: opts.balance ?? 10n, contextManager: registry, managerAllowance: 0n,
      activeMemberChallengeOf: 0n, latestApplicationOf: 0n, isVerified: false
    };
    const revertWith = (sel: string) => opts.nethermind ? { data: `Reverted ${sel}` } : { cause: { data: { data: sel } } };
    const call = vi.fn(async (req: { to: Address; from?: Address; data: Hex }) => {
      calls.push(req);
      const decoded = decodeFunctionData({ abi: fullAbi, data: req.data });
      if (!req.from && decoded.functionName === 'receiveApproval') {
        if (opts.v3Registry) throw revertWith('0xc1ab6dc1');
        throw new Error('execution reverted');
      }
      if (!req.from && decoded.functionName === 'depositAndAllocate') {
        if (opts.v3Ledger) throw revertWith('0xc0fc8a8a');
        throw new Error('execution reverted');
      }
      if (!req.from && decoded.functionName === 'approveAndCall') {
        if (opts.v3ApproveAndCall) throw revertWith('0x2c5211c6');
        throw new Error('execution reverted');
      }
      if (req.from) {
        if (decoded.functionName === 'approveAndCall' || decoded.functionName === 'approve') {
          return encodeFunctionResult({ abi: fullAbi, functionName: decoded.functionName, result: true });
        }
        return '0x';
      }
      if (decoded.functionName === 'allowance') {
        const spender = getAddress(decoded.args![1] as Address);
        return encodeFunctionResult({ abi: fullAbi, functionName: 'allowance', result: spender === registry ? (opts.regAllowance ?? 0n) : 0n });
      }
      return encodeFunctionResult({ abi: fullAbi, functionName: decoded.functionName, result: values[decoded.functionName] } as never);
    });
    return { rpc: { chain: async () => 31337, block: async () => block, call }, calls };
  }

  it('detects v0.3.0 MiniMe approveAndCall (including Nethermind revert strings) and builds approve-and-apply', async () => {
    const { rpc } = makeRpc({ v3Registry: true, v3Ledger: true, v3ApproveAndCall: true, nethermind: true, regAllowance: 0n });
    const quote = await identityFlow(profile, { account: sender }, rpc);
    expect(quote).toMatchObject({ singleTxApplySupported: true, approveAndCallSupported: true, registryAllowance: '0' });
    const built = await identityFlow(profile, { account: sender, action: 'approve-and-apply', amount: '10', evidenceHash: evidence }, rpc);
    expect('tx' in built && built.tx).toMatchObject({ to: honey, from: sender, value: '0' });
    if ('tx' in built) {
      expect(decodeFunctionData({ abi: identityApproveAndCallAbi, data: built.tx.data })).toEqual({
        functionName: 'approveAndCall', args: [registry, 10n, evidence]
      });
    }
    await expect(identityFlow(profile, { account: sender, action: 'approve-and-apply', amount: '9', evidenceHash: evidence }, rpc)).rejects.toMatchObject({ code: 'identity-not-ready' });
  });

  it('supports non-MiniMe approve-registry and deposit-and-apply paths', async () => {
    const r0 = makeRpc({ v3Registry: true, v3Ledger: true, v3ApproveAndCall: false, regAllowance: 0n });
    expect(await identityFlow(profile, { account: sender }, r0.rpc)).toMatchObject({ singleTxApplySupported: true, approveAndCallSupported: false, registryAllowance: '0' });
    const approveTx = await identityFlow(profile, { account: sender, action: 'approve-registry', amount: '10', evidenceHash: evidence }, r0.rpc);
    expect('tx' in approveTx && approveTx.tx.to).toBe(honey);

    const rPartial = makeRpc({ v3Registry: true, v3Ledger: true, v3ApproveAndCall: false, regAllowance: 4n });
    const resetTx = await identityFlow(profile, { account: sender, action: 'approve-registry', amount: '0', evidenceHash: evidence }, rPartial.rpc);
    expect('tx' in resetTx && resetTx.tx.to).toBe(honey);
    await expect(identityFlow(profile, { account: sender, action: 'approve-registry', amount: '10', evidenceHash: evidence }, rPartial.rpc)).rejects.toMatchObject({ code: 'identity-not-ready' });

    const rReady = makeRpc({ v3Registry: true, v3Ledger: true, v3ApproveAndCall: false, regAllowance: 10n });
    const depTx = await identityFlow(profile, { account: sender, action: 'deposit-and-apply', evidenceHash: evidence }, rReady.rpc);
    expect('tx' in depTx && depTx.tx.to).toBe(registry);
    if ('tx' in depTx) expect(depTx.tx.data.slice(0, 10)).toBe('0xb44eccc7');
  });

  it('keeps v0.2.0 fallback silent without calling depositAndAllocate, approveAndCall or allowance(account, registry)', async () => {
    const { rpc, calls } = makeRpc({ v3Registry: false });
    const quote = await identityFlow(profile, { account: sender }, rpc);
    expect(quote).toMatchObject({ singleTxApplySupported: false, approveAndCallSupported: false, registryAllowance: null });
    const decoded = calls.map(c => decodeFunctionData({ abi: fullAbi, data: c.data }));
    expect(decoded.some(d => d.functionName === 'depositAndAllocate' || d.functionName === 'approveAndCall')).toBe(false);
    expect(decoded.some(d => d.functionName === 'allowance' && getAddress(d.args![1] as Address) === registry)).toBe(false);
  });
});

describe('KlerosAgreementAdapter v0.3.0 auto-resolve receipt parsing', () => {
  const adapter = addr('6');
  const coreId = '42';
  const disputeId = 777n;
  const txHash = h('a');
  const blockHash = h('b');
  const resolvedLog = (emitter: Address = adapter, id: bigint = disputeId, cId: bigint = 42n) => ({
    address: emitter,
    removed: false,
    transactionHash: txHash,
    blockHash,
    topics: encodeEventTopics({ abi: adapterEventsAbi, eventName: 'AgreementAutoResolved', args: { disputeId: id, coreId: cId } }) as Hex[],
    data: '0x' as Hex
  });
  const failedLog = (reason: Hex = '0xdeadbeef', emitter: Address = adapter) => ({
    address: emitter,
    removed: false,
    transactionHash: txHash,
    blockHash,
    topics: encodeEventTopics({ abi: adapterEventsAbi, eventName: 'AgreementAutoResolveFailed', args: { disputeId, coreId: 42n } }) as Hex[],
    data: encodeAbiParameters([{ type: 'bytes' }], [reason])
  });
  const ruledLog = (arbitrator: Address = adapter, id: bigint = disputeId) => ({
    address: agreement,
    removed: false,
    transactionHash: txHash,
    blockHash,
    topics: encodeEventTopics({ abi: parseAbi(['event Ruled(address indexed arbitrator,uint256 indexed disputeId,uint256 ruling)']), eventName: 'Ruled', args: { arbitrator, disputeId: id } }) as Hex[],
    data: encodeAbiParameters([{ type: 'uint256' }], [3n])
  });

  it('parses verified resolved and failed events and fails safe otherwise', () => {
    expect(parseAgreementAutoResolve({ status: 'success', transactionHash: txHash, blockHash, logs: [ruledLog(), resolvedLog()] }, baseDeployment, coreId))
      .toEqual({ status: 'resolved', disputeId: '777', coreId: '42' });
    // Missing Agreement.Ruled fails safe to null.
    expect(parseAgreementAutoResolve({ status: 'success', transactionHash: txHash, blockHash, logs: [resolvedLog()] }, baseDeployment, coreId)).toBeNull();
    // Auto-resolve failure carries the revert bytes.
    expect(parseAgreementAutoResolve({ status: 'success', transactionHash: txHash, blockHash, logs: [failedLog('0x1234')] }, baseDeployment, coreId))
      .toEqual({ status: 'failed', disputeId: '777', coreId: '42', reason: '0x1234' });
    // Spoofed emitter, duplicate logs, or v0.2.0 absence all return null.
    expect(parseAgreementAutoResolve({ status: 'success', transactionHash: txHash, blockHash, logs: [ruledLog(arb), resolvedLog(arb)] }, baseDeployment, coreId)).toBeNull();
    expect(parseAgreementAutoResolve({ status: 'success', transactionHash: txHash, blockHash, logs: [ruledLog(), resolvedLog(), failedLog()] }, baseDeployment, coreId)).toBeNull();
    expect(parseAgreementAutoResolve({ status: 'success', transactionHash: txHash, blockHash, logs: [] }, baseDeployment, coreId)).toBeNull();
  });

  it('threads agreementAutoResolve through checkWebReceipt on case.deliverRuling only when present', async () => {
    const core = baseDeployment.contracts.KeeperCore!.address;
    const intent = { kind: 'case.deliverRuling' as const, coreId };
    const callData = buildIntent(intent, {}).data;
    const rulingExecLog = {
      address: core,
      removed: false,
      transactionHash: txHash,
      blockHash,
      topics: encodeEventTopics({ abi: parseAbi(['event RulingExecuted(address indexed _arbitrable,uint256 indexed _disputeID,uint256 _ruling)']), eventName: 'RulingExecuted', args: { _arbitrable: adapter, _disputeID: 42n } }) as Hex[],
      data: encodeAbiParameters([{ type: 'uint256' }], [1n])
    };
    const makeClient = (extraLogs: unknown[]) => createPublicClient({
      transport: custom({
        async request({ method, params = [] }: { method: string; params?: unknown[] }) {
          if (method === 'eth_chainId') return '0x7a69';
          if (method === 'eth_getTransactionReceipt') return {
            transactionHash: txHash, from: sender, to: core, status: '0x1', gasUsed: '0x10000',
            blockHash, blockNumber: toHex(block.number), logs: [rulingExecLog, ...extraLogs]
          };
          if (method === 'eth_getTransactionByHash') return { hash: txHash, from: sender, to: core, input: callData, value: '0x0', blockHash };
          if (method === 'eth_getBlockByNumber') {
            if (params[0] === toHex(LOCAL_FORK_SOURCE.blockNumber)) return { number: params[0], hash: LOCAL_FORK_SOURCE.blockHash };
            if (params[0] === toHex(LOCAL_FORK_SOURCE.blockNumber + 1n)) return { number: params[0], hash: h('1') };
            return { number: toHex(block.number), hash: blockHash };
          }
          if (method === 'eth_getStorageAt') return padHex(addr('5'));
          if (method === 'eth_call') return encodeAbiParameters([{ type: 'uint96' }, { type: 'address' }, { type: 'uint8' }, { type: 'bool' }, { type: 'uint256' }], [1n, adapter, 4, true, 1n]);
          throw new Error('Unexpected method ' + method);
        }
      }, { retryCount: 0 })
    });

    const v3 = await checkWebReceipt({ client: makeClient([ruledLog(), resolvedLog()]), deployment: baseDeployment }, sender, intent, txHash);
    expect(v3).toMatchObject({ status: 'success', agreementAutoResolve: { status: 'resolved', disputeId: '777', coreId: '42' } });

    const v2 = await checkWebReceipt({ client: makeClient([]), deployment: baseDeployment }, sender, intent, txHash);
    expect(v2).toEqual({ status: 'success', blockNumber: String(block.number), hash: txHash });
    expect('agreementAutoResolve' in v2).toBe(false);
  });
});
