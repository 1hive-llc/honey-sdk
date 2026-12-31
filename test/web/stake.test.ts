import { courtParamsEnd } from '../../src/kleros-abis.js';
import { decodeFunctionData, encodeFunctionResult, type Abi, type Address, zeroAddress } from 'viem';
import { expect, it, vi } from 'vitest';
import { adapterAbi, coreAbi, eligibilityAbi, sortitionAbi, strategyAbi } from '../../src/kleros-abis.js';
import { erc20Abi } from '../../src/abis/erc20.js';
import { TOKENS } from '../../src/onehive/addresses.js';
import type { Profile } from '../../src/web/profile.js';
import { queryStake, type StakeDeps } from '../../src/web/stake.js';

const [account, adapter, core, sortition, roster, strategy] = [1, 2, 3, 4, 5, 6].map(
  n => ('0x' + String(n).repeat(40)) as Address) as [Address, Address, Address, Address, Address, Address];
const hash = `0x${'ba'.repeat(32)}` as const;
const p: Profile = { chainId: 31337, honey: TOKENS.HNY, contracts: {}, jurySimulation: true, verifiedTestDao: false, adapter, stake: { core, courtId: '1' } };
const unit = 10n ** 18n;
const input = { account, target: '51.000000000000000001', blockHash: hash };
function mock({ phase = 0, eligible = true, allowance = 20n * unit, moduleCore = core, queued = false,
  coreToken = TOKENS.HNY as Address, reject = false, hidden = false, paused = false, maxStakePerJuror = 100n * unit,
  maxTotalStaked = 1000n * unit, totalStaked = 50n * unit, balance = 30n * unit }: { phase?: number; eligible?: boolean; allowance?: bigint;
    moduleCore?: Address; coreToken?: Address; reject?: boolean; queued?: boolean; hidden?: boolean; paused?: boolean;
    maxStakePerJuror?: bigint; maxTotalStaked?: bigint; totalStaked?: bigint; balance?: bigint } = {}) {
  const targets = new Map<Address, [Abi, Record<string, unknown>]>([
    [adapter, [adapterAbi, { core, honey: TOKENS.HNY }]],
    [core, [coreAbi, { pinakion: coreToken, sortitionModule: sortition, paused, jurorNft: zeroAddress,
      courts: [0n, 10n * unit, 0n, 0n, roster], getTimesPerPeriod: [120n, 120n, 120n, 120n],
      getAdditionalCourtParams: { hiddenVotes: hidden, jurorsForCourtJump: 5n, timesPerPeriod: [120n, 120n, 120n, 120n] } }]],
    [roster, [eligibilityAbi, { isEligible: eligible }]],
    [sortition, [sortitionAbi, { core: moduleCore, phase, getJurorBalance: [50n * unit, 12n * unit, 50n * unit, 1n],
      delayedStakeReadIndex:1n, delayedStakeWriteIndex:queued ? 1n : 0n, delayedStakes:[account,1n,30n * unit],
      stakeWeightStrategy: strategy, stakeIdentityOfWallet: account, totalStaked,
      maxStakePerJuror, maxTotalStaked }]],
    [strategy, [strategyAbi, { usesIdentityWeight: true, identityOf: account }]],
    [TOKENS.HNY, [erc20Abi, { decimals: 18, symbol: 'HNY', balanceOf: balance, allowance }]]
  ]);
  const call = vi.fn<StakeDeps['call']>(async ({ from, to, data }, canonical) => {
    expect(canonical).toBe(hash);
    const [abi, results] = targets.get(to)!;
    const decoded = decodeFunctionData({ abi, data });
    if (decoded.functionName === 'setStake') {
      expect([from, to, decoded.args]).toEqual([account, core, [1n, 51n * unit + 1n]]);
      if (reject) throw new Error('not for public output');
      return '0x';
    }
    if (decoded.functionName === 'getAdditionalCourtParams' && decoded.args?.[1] !== 0n) throw { data: courtParamsEnd };
    expect(from).toBeUndefined();
    expect(results).toHaveProperty(decoded.functionName);
    return encodeFunctionResult({ abi, functionName: decoded.functionName, result: results[decoded.functionName] });
  });
  return { chain: async () => 31337, block: async () => ({ hash, number: 10n, timestamp: 20n }), call };
}

it('reads the configured court and separates court stake, locked HNY, and token allowance', async () => {
  const rpc = mock();
  expect(await queryStake(p, { account }, rpc)).toMatchObject({ account, blockHash: hash, courtId: '1', eligible: true, queuedStakeRaw:[],
    currentStakeRaw: String(50n * unit), totalLockedRaw: String(12n * unit), minimumStakeRaw: String(10n * unit),
    maxStakePerJurorRaw: String(100n * unit), maxTotalStakedRaw: String(1000n * unit), totalStakedRaw: String(50n * unit),
    balanceRaw: String(30n * unit), allowanceRaw: String(20n * unit) });
  expect(rpc.call.mock.calls.every(([req]) => !req.from)).toBe(true);
});
it('reports queued target changes for this wallet', async () => {
  expect(await queryStake(p,{account},mock({queued:true}))).toMatchObject({queuedStakeRaw:[String(30n * unit)]});
});

it.each([[0, 'immediate'], [1, 'delayed'], [2, 'delayed']] as const)(
  'pins the getter reads and actor-specific simulation in phase %s, without returning signing data', async (phase, delivery) => {
    const rpc = mock({ phase });
    const preview = await queryStake(p, input, rpc);
    expect(preview).toMatchObject({ account, blockHash: hash, delivery, submitted: false, targetStakeRaw: String(51n * unit + 1n) });
    expect(rpc.call.mock.calls.filter(([req]) => !!req.from)).toHaveLength(1);
    expect('tx' in preview && preview.tx.data).toBe(rpc.call.mock.calls.find(([req]) => !!req.from)?.[0].data);
  });

it('accepts an earlier review block and disables writes on an unbound remote profile', async () => {
  const rpc = mock();
  await expect(queryStake(p, { ...input, blockHash: '0x' + 'ab'.repeat(32) }, rpc)).resolves.toHaveProperty('tx');
  rpc.call.mockClear();
  await expect(queryStake({ ...p, jurySimulation: false }, input, rpc)).rejects
    .toMatchObject({ code: 'stake-not-ready' });
  expect(rpc.call).not.toHaveBeenCalled();
});

it.each([{ allowance: unit }])('blocks planner rejection before simulation: %o', async (options) => {
  const rpc = mock(options);
  await expect(queryStake(p, input, rpc)).rejects.toMatchObject({ code: 'stake-not-ready' });
  expect(rpc.call.mock.calls.every(([req]) => !req.from)).toBe(true);
});

it('fails closed for linkage mismatch or a reverted call', async () => {
  await expect(queryStake(p, { account }, mock({ moduleCore: adapter }))).rejects.toMatchObject({ code: 'unavailable' });
  await expect(queryStake(p, { account }, mock({ coreToken: adapter }))).rejects.toMatchObject({ code: 'unavailable' });
  await expect(queryStake(p, input, mock({ reject: true }))).rejects.toMatchObject({ code: 'simulation' });
});

it('refuses an ineligible wallet before simulation', async () => {
  const rpc = mock({ eligible: false });
  await expect(queryStake(p, input, rpc)).rejects.toMatchObject({ code: 'stake-ineligible' });
  expect(rpc.call.mock.calls.every(([req]) => !req.from)).toBe(true);
});

it('blocks stake increases when the bound group uses hidden rulings', async () => {
  const rpc = mock({ hidden: true });
  await expect(queryStake(p, input, rpc)).rejects.toMatchObject({ code: 'stake-hidden-votes' });
  expect(rpc.call.mock.calls.every(([request]) => !request.from)).toBe(true);
});

it('maps juror cap, total cap, and paused rejections to explicit failure codes', async () => {
  await expect(queryStake(p, { ...input, target: '101' }, mock({ balance: 100n * unit, allowance: 100n * unit, maxStakePerJuror: 100n * unit })))
    .rejects.toMatchObject({ code: 'stake-juror-cap' });
  await expect(queryStake(p, { ...input, target: '55' }, mock({ totalStaked: 998n * unit, maxTotalStaked: 1000n * unit })))
    .rejects.toMatchObject({ code: 'stake-total-cap' });
  await expect(queryStake(p, input, mock({ paused: true })))
    .rejects.toMatchObject({ code: 'stake-paused' });
});
