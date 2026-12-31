import { readFileSync } from 'node:fs';
import {
  createPublicClient, custom, decodeFunctionData, encodeFunctionResult, getAddress,
  keccak256, maxUint256, padHex, parseAbi, toHex, zeroAddress, type Abi, type Address, type Hex
} from 'viem';
import { expect } from 'vitest';
import { erc20Abi } from '../../src/abis/erc20.js';
import { parseTestDaoManifest, testDaoDeployment } from '../../src/test-dao-manifest.js';
import { checkFundingPlan } from '../../src/web/funding-plan.js';
import { identityFlow } from '../../src/web/identity-flow.js';
import { checkWebIntent } from '../../src/web/shared-policy.js';

const manifest = parseTestDaoManifest(JSON.parse(readFileSync(
  new URL('../fixtures/test-dao.synthetic.json', import.meta.url), 'utf8'
)));
const deployment = testDaoDeployment(manifest);
const contracts = deployment.contracts;
const ledger = getAddress(contracts.IdentityStakeRegistry!.address);
const registry = getAddress(contracts.IdentityRegistry!.address);
const honey = getAddress(contracts.Honey!.address);
const arbitrator = getAddress(contracts.IdentityArbitrator!.address);
const agreement = contracts.Agreement!;
const proxy = agreement.proxy!;
const from = getAddress('0x000000000000000000000000000000000000beef');
const context = keccak256(toHex('honey-v2.stake-context.identity-bond'));
const bond = 10n ** 17n;
const block = { number: 200n, hash: keccak256(toHex('current')), timestamp: 1_760_000_000n };
const approve = { kind: 'token.approve', funding: 'identity.deposit', amount: String(bond) };
const deposit = { kind: 'identity.deposit', amount: String(bond) };
const permission = { kind: 'identity.approveManager', amount: String(bond) };
const apply = { kind: 'identity.apply', evidenceHash: keccak256(toHex('synthetic evidence')) };

// Independent wire shapes from honey-protocol e4601d2, abi/v0.2.0.
const stakeAbi = parseAbi([
  'function stakeToken() view returns (address)',
  'function withdrawableBalanceOf(address) view returns (uint256)',
  'function deposit(uint256)',
  'function contextManager(bytes32) view returns (address)',
  'function managerAllowance(address,bytes32,address) view returns (uint256)',
  'function approveManager(bytes32,address,uint256)'
]);
const abis: Record<Address, Abi> = {
  [honey]: erc20Abi,
  [ledger]: stakeAbi,
  [registry]: parseAbi([
    'function stakeRegistry() view returns (address)', 'function arbitrator() view returns (address)',
    'function applicationBond() view returns (uint256)', 'function challengeBond() view returns (uint256)',
    'function responseBond() view returns (uint256)', 'function challengeDuration() view returns (uint64)',
    'function responseDuration() view returns (uint64)', 'function activeMemberChallengeOf(address) view returns (uint256)',
    'function isVerified(address) view returns (bool)', 'function latestApplicationOf(address) view returns (uint256)',
    'function applyForVerification(bytes32) returns (uint256)'
  ]),
  [arbitrator]: parseAbi(['function feeToken() view returns (address)', 'function arbitrationCost() view returns (uint256)']),
  [getAddress(agreement.address)]: parseAbi([
    'function kernel() view returns (address)', 'function appId() view returns (bytes32)',
    'function getCurrentSettingId() view returns (uint256)',
    'function getSetting(uint256) view returns (address,address,string,bytes)'
  ]),
  [getAddress(proxy.kernel)]: parseAbi(['function getApp(bytes32,bytes32) view returns (address)'])
};

type Call = { to: Address; from?: Address; data: Hex };
type State = { available: bigint; allowance: bigint; permission: bigint; latest: bigint; balance: bigint };
type Options = Partial<State> & {
  manager?: Address;
  bond?: bigint;
  ignoreGrant?: boolean;
  mined?: { data: Hex; log: { address: Address; topics: Hex[]; data: Hex }; batch?: boolean; blockHash?: Hex };
};

// One synthetic account. Each simulation starts from the same snapshot and carries
// state through its calls. Only the transport is substituted, no SDK policy mocks.
function model(options: Options = {}) {
  const initial: State = {
    available: options.available ?? 0n, allowance: options.allowance ?? 0n,
    permission: options.permission ?? 0n, latest: options.latest ?? 0n, balance: options.balance ?? bond
  };
  const required = options.bond ?? bond;
  const manager = options.manager ?? registry;
  const simulations: string[][] = [];

  function execute(state: State, call: Call, trace: string[] = []): Hex {
    const abi = abis[getAddress(call.to)]!;
    const { functionName, args = [] } = decodeFunctionData({ abi, data: call.data });
    trace.push(functionName);
    const result = (value: unknown) => encodeFunctionResult({ abi, functionName, result: value });
    switch (functionName) {
      case 'kernel': return result(proxy.kernel);
      case 'appId': return result(proxy.appId);
      case 'getApp':
        expect(args).toEqual([keccak256(toHex('base')), proxy.appId]);
        return result(proxy.implementation);
      case 'getCurrentSettingId': return result(1n);
      case 'getSetting': return result([manifest.agreementAdapter, zeroAddress, '', '0x']);
      case 'stakeRegistry': return result(ledger);
      case 'arbitrator': return result(arbitrator);
      case 'stakeToken': case 'feeToken': return result(honey);
      case 'symbol': return result('HNY');
      case 'decimals': return result(18);
      case 'balanceOf': return result(args[0] === from ? state.balance : 0n);
      case 'applicationBond': return result(required);
      case 'challengeBond': case 'responseBond': case 'challengeDuration': case 'responseDuration':
      case 'arbitrationCost': case 'activeMemberChallengeOf': return result(0n);
      case 'isVerified': return result(false);
      case 'allowance': expect(args).toEqual([from, ledger]); return result(state.allowance);
      case 'withdrawableBalanceOf': expect(args).toEqual([from]); return result(state.available);
      case 'latestApplicationOf': expect(args).toEqual([from]); return result(state.latest);
      case 'contextManager': expect(args).toEqual([context]); return result(manager);
      case 'managerAllowance':
        expect(args).toEqual([from, context, registry]);
        return result(state.permission);
    }
    expect(getAddress(call.from!)).toBe(from);
    switch (functionName) {
      case 'approve':
        expect(args[0]).toBe(ledger);
        state.allowance = args[1] as bigint;
        return result(true);
      case 'deposit': {
        const amount = args[0] as bigint;
        if (state.allowance < amount || state.balance < amount) throw Error('Unfunded deposit');
        state.balance -= amount;
        state.allowance -= amount;
        state.available += amount;
        return '0x';
      }
      case 'approveManager':
        expect(args.slice(0, 2)).toEqual([context, manager]);
        if (!options.ignoreGrant) state.permission = args[2] as bigint;
        return '0x';
      case 'applyForVerification':
        if (manager !== registry || state.available < required || state.latest) throw Error('Cannot allocate');
        if (state.permission < required) throw Error('LockNotApproved');
        if (state.permission !== maxUint256) state.permission -= required;
        state.available -= required;
        return result(++state.latest);
      default: throw Error('Unexpected call ' + functionName);
    }
  }

  const client = createPublicClient({ transport: custom({
    async request({ method, params = [] }: { method: string; params?: unknown[] }) {
      switch (method) {
        case 'eth_chainId': return '0x64';
        case 'eth_getTransactionReceipt': return {
          transactionHash: params[0], from, to: options.mined!.batch ? from : ledger,
          status: '0x1', gasUsed: '0x10000', blockHash: options.mined!.blockHash ?? block.hash,
          blockNumber: toHex(block.number), logs: [options.mined!.log]
        };
        case 'eth_getTransactionByHash': return {
          hash: params[0],
          from, to: options.mined!.batch ? from : ledger, input: options.mined!.batch ? '0x' : options.mined!.data,
          value: '0x0', blockHash: options.mined!.blockHash ?? block.hash
        };
        case 'debug_traceTransaction': return {
          calls: [{ type: 'CALL', from, to: ledger, input: options.mined!.data, value: '0x0' }]
        };
        case 'eth_getBlockByNumber': {
          const source = manifest.sourceBlock;
          return params[0] === toHex(source.blockNumber)
            ? { number: params[0], hash: source.blockHash }
            : { number: toHex(block.number), hash: block.hash };
        }
        case 'eth_getCode': return '0x6080604052';
        case 'eth_getStorageAt':
          expect(getAddress(params[0] as Address)).toBe(registry);
          expect(params[2]).toBe(toHex(block.number));
          return padHex(arbitrator);
        case 'eth_estimateGas': case 'eth_call': {
          expect(params[1]).toBe(toHex(block.number));
          const data = execute({ ...initial }, params[0] as Call);
          return method === 'eth_call' ? data : '0x10000';
        }
        case 'eth_simulateV1': {
          expect(params[1]).toBe(toHex(block.number));
          const { blockStateCalls } = params[0] as { blockStateCalls: { calls: Call[] }[] };
          const state = { ...initial };
          return blockStateCalls.map(({ calls }) => {
            const trace: string[] = [];
            simulations.push(trace);
            return { number: toHex(block.number + 1n), calls: calls.map(call => ({
              status: '0x1', gasUsed: '0x10000', logs: [], returnData: execute(state, call, trace)
            })) };
          });
        }
        default: throw Error('Unexpected method ' + method);
      }
    }
  }, { retryCount: 0 }) });
  const flow = (input: Omit<Parameters<typeof identityFlow>[1], 'account'>) => identityFlow({
    chainId: 100, honey, contracts: {}, jurySimulation: true, verifiedTestDao: true, identityRegistry: registry
  }, { account: from, ...input }, {
    chain: async () => 100, block: async () => block,
    async call(call, hash) {
      expect(hash).toBe(block.hash);
      return execute({ ...initial }, call);
    }
  });
  return {
    client, simulations, flow,
    plan: (intent: unknown = approve, funding?: unknown) =>
      checkFundingPlan(client, deployment, from, intent, intent === approve ? deposit : funding, apply),
    check: (intent: unknown) => checkWebIntent({ client, deployment }, from, intent)
  };
}

export { model, deployment, from, approve, deposit, permission, apply, registry, ledger, arbitrator, honey, bond, context, block };
