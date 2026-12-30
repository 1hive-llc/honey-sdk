import { describe, expect, it } from 'vitest';
import {
  createPublicClient, custom, decodeFunctionData, encodeAbiParameters, encodeEventTopics, encodeFunctionData, encodeFunctionResult, getAddress, keccak256, padHex, parseAbi, toHex, zeroAddress,
  type Abi, type Address, type Hex
} from 'viem';
import { checkReader } from '../src/check-reader.js';
import { checkReceipt } from '../src/check-receipt.js';
import { checkTransaction, type CheckedTransaction, type PrivateForkBinding } from '../src/check-transaction.js';
import { adapterAbi, blockhashRngAbi, coreAbi, sortitionAbi } from '../src/kleros-abis.js';
import { agreementAbi, agreementResolutionAbi } from '../src/abis/agreement.js';
import { convictionVotingAbi } from '../src/abis/convictionVoting.js';
import type { Deployment } from '../src/deployments.js';
import { intentRefusal } from '../src/intents.js';
import { discoverKeeperReopen, queryKeeperAction } from '../src/web/keeper.js';
import type { Profile } from '../src/web/profile.js';

// draw-331/reader: the real check reader over a synthetic JSON-RPC boundary. Only the transport is
// substituted. Contract state follows the vendored Kleros v2 sources (SortitionModule.passPhase, KlerosCore.draw /
// passPeriod, BlockhashRNG views); calls are decoded from the SDK's own calldata. No network, no stub reader.
const h = (n: string) => `0x${n.repeat(64)}` as Hex;
const a = (n: string) => `0x${n.repeat(40)}` as Address;
const acct = a('1'), other = a('2'), staking = a('3'), kernel = a('4'), agreement = a('5'), adapter = a('6'), core = a('7'), coreImpl = a('8');
const sortition = a('9'), conviction = a('c'), honey = a('d'), rng = a('e'), strangerAdapter = `0x${'0'.repeat(39)}b` as Address;
const agreementImpl = a('f'), convictionImpl = a('b'), agreementApp = h('d'), convictionApp = h('6');
const rngCode = '0x6080604052348015600f57600080fd5b50' as Hex;
const src = { blockNumber: 100n, blockHash: h('a') }, fork = { blockNumber: 200n, blockHash: h('b') }, head = { number: 201n, hash: h('c'), timestamp: 1000n };
const actionId = 9n, coreId = 4n, localId = 2n, challengeId = 5n, proposalId = 11n, courtId = 1n, paramsIndex = 2n;
const deployment = {
  label: 'test-dao-fork', chainId: 31337, checkpoint: fork, sourceCheckpoint: src, collateralSpender: staking, tokens: {}, agreementArbitrators: [adapter],
  contracts: {
    AgreementStaking: { address: staking }, Honey: { address: honey },
    Agreement: { address: agreement, proxy: { kernel, appId: agreementApp, implementation: agreementImpl } },
    ConvictionVoting: { address: conviction, proxy: { kernel, appId: convictionApp, implementation: convictionImpl } },
    KeeperCore: { address: core, uupsImplementation: coreImpl }
  }
} as unknown as Deployment;
const pf = (o: Record<string, unknown> = {}) => ({ mode: 'private', label: 'test-dao-fork', chainId: 31337, account: acct, sourceCheckpoint: src, forkCheckpoint: fork, drawRng: { address: rng, codeHash: keccak256(rngCode) }, ...o }) as unknown as PrivateForkBinding;

const proxyAbi = parseAbi(['function kernel() view returns (address)', 'function appId() view returns (bytes32)']);
const kernelAbi = parseAbi(['function getApp(bytes32,bytes32) view returns (address)']);
const events = parseAbi(['event NewPhase(uint8 _phase)', 'event Draw(address indexed _address,uint256 indexed _disputeID,uint256 _roundID,uint256 _voteID)', 'event NewPeriod(uint256 indexed _disputeID,uint8 _period)']);
const abis: Record<string, Abi> = {
  [core]: coreAbi, [sortition]: sortitionAbi, [rng]: blockhashRngAbi, [adapter]: adapterAbi, [strangerAdapter]: adapterAbi, [kernel]: kernelAbi,
  [agreement]: [...agreementAbi, ...agreementResolutionAbi, ...proxyAbi] as Abi, [conviction]: [...convictionVotingAbi, ...proxyAbi] as Abi
};

type World = {
  phase: number; lastPhaseChange: bigint; minStakingTime: bigint; disputesWithoutJurors: bigint; readyAt: bigint;
  rngAtPin: Address; rngNow: Address; consumer: Address; code: Hex;
  period: number; drawn: Address[]; nbVotes: bigint; lastPeriodChange: bigint; evidenceTime: bigint; hiddenVotes: boolean; paused: boolean; graceEnd: bigint; rounds: bigint;
  arbitrated: Address; settingArbitrator: Address; mappedCore: bigint; challengeState: number; proposalAction: bigint; noEffect: boolean; jurors: Address[];
  /** : models block.timestamp - lastPhaseChange >= maxDrawingTime (SortitionModule.sol:236-240); the SDK must never rely on it. */
  drawTimeout?: boolean;
};
const base = (o: Partial<World> = {}): World => ({
  phase: 0, lastPhaseChange: 900n, minStakingTime: 60n, disputesWithoutJurors: 1n, readyAt: 0n, rngAtPin: rng, rngNow: rng, consumer: sortition, code: rngCode,
  period: 0, drawn: [], nbVotes: 3n, lastPeriodChange: 800n, evidenceTime: 100n, hiddenVotes: false, paused: false, graceEnd: 0n, rounds: 1n,
  arbitrated: adapter, settingArbitrator: adapter, mappedCore: coreId, challengeState: 2, proposalAction: actionId, noEffect: false, jurors: [a('a'), a('b'), a('c')], ...o
});

type Call = { from?: Address; to: Address; data: Hex };
function rpc(initial: World) {
  const seen: string[] = [];
  const at = (tag: unknown) => typeof tag === 'string' && tag.startsWith('0x') ? BigInt(tag) : head.number;
  function execute(w: World, call: Call, block: bigint): Hex {
    const to = call.to.toLowerCase(), abi = abis[to];
    if (!abi) throw Error('Unexpected target ' + to);
    const { functionName, args = [] } = decodeFunctionData({ abi, data: call.data }) as { functionName: string; args?: readonly unknown[] };
    seen.push(`${to.slice(0, 4)}.${functionName}(${args.map(String).join(',')})@${block}`);
    const r = (result: unknown) => encodeFunctionResult({ abi, functionName, result } as never);
    const ready = w.readyAt !== 0n && head.timestamp >= w.readyAt;
    if (to === rng) switch (functionName) {
      case 'consumer': return r(w.consumer);
      case 'isRandomnessReady': return r(ready);
      case 'getRandomnessReadyTimestamp': return r(w.readyAt);
    }
    if (to === sortition) switch (functionName) {
      case 'core': return r(core);
      case 'rng': return r(block === fork.blockNumber ? w.rngAtPin : w.rngNow);
      case 'phase': return r(w.phase);
      case 'lastPhaseChange': return r(w.lastPhaseChange);
      case 'minStakingTime': return r(w.minStakingTime);
      case 'disputesWithoutJurors': return r(w.disputesWithoutJurors);
      case 'delayedStakeReadIndex': case 'delayedStakeWriteIndex': return r(1n); // : one queued Keeper change
      case 'passPhase': // SortitionModule.sol:226-246; the module, not the member, calls the RNG.
        if (w.phase === 0) { if (head.timestamp - w.lastPhaseChange < w.minStakingTime || w.disputesWithoutJurors === 0n) throw Error('StakingNotPossibleInThisPhase'); }
        else if (w.phase === 1) { if (!ready) throw Error('RandomNumberNotReady'); }
        else if (w.phase === 2) { if (w.disputesWithoutJurors !== 0n && !w.drawTimeout) throw Error('DisputesWithoutJurorsAndMaxDrawingTimeNotPassed'); }
        if (!w.noEffect) { w.phase = (w.phase + 1) % 3; w.lastPhaseChange = head.timestamp; }
        return '0x';
    }
    if (to === core) {
      const live = (id: unknown) => id === coreId;
      switch (functionName) {
        case 'sortitionModule': return r(sortition);
        case 'pinakion': return r(honey);
        case 'arbitrationPaused': return r(w.paused);
        case 'arbitrationPauseGracePeriodEnd': return r(w.graceEnd);
        case 'disputes': return r(live(args[0]) ? [courtId, w.arbitrated, w.period, false, w.lastPeriodChange] : [0n, zeroAddress, 0, false, 0n]);
        case 'getNumberOfRounds': return r(live(args[0]) ? w.rounds : 0n);
        case 'getRoundInfo': return r({ disputeKitID: 1n, pnkAtStakePerJuror: 0n, totalFeesForJurors: 0n, nbVotes: w.nbVotes, repartitions: 0n, pnkPenalties: 0n, drawnJurors: w.drawn, drawnJurorFromCourtIDs: w.drawn.map(() => courtId), sumFeeRewardPaid: 0n, sumPnkRewardPaid: 0n, feeToken: zeroAddress, drawIterations: 0n, courtParamsIndex: paramsIndex, __gap: Array(10).fill(0n) });
        // Only the round's own parameter index carries the case's evidence time; any other index would block the step.
        case 'getAdditionalCourtParams': return r({ hiddenVotes: w.hiddenVotes, jurorsForCourtJump: 0n, timesPerPeriod: [args[0] === courtId && args[1] === paramsIndex ? w.evidenceTime : 10_000n, 0n, 0n, 0n] });
        case 'draw': { // KlerosCore.sol:815-840
          if (w.paused || !live(args[0]) || w.period !== 0 || w.phase !== 2) throw Error('NotDrawingPhase');
          const start = w.drawn.length, n = Math.min(Number(args[1]), Number(w.nbVotes) - start);
          if (!w.noEffect) w.drawn = [...w.drawn, ...w.jurors.slice(start, start + n)];
          return r(BigInt(w.drawn.length));
        }
        case 'passPeriod': // KlerosCore.sol:763-790, evidence -> vote (public votes)
          if (w.paused || !live(args[0]) || w.period !== 0 || BigInt(w.drawn.length) !== w.nbVotes || head.timestamp - w.lastPeriodChange < w.evidenceTime) throw Error('EvidenceNotPassedAndNotAppeal');
          if (!w.noEffect) { w.period = w.hiddenVotes ? 1 : 2; w.lastPeriodChange = head.timestamp; }
          return '0x';
      }
    }
    if (to === agreement) switch (functionName) {
      case 'kernel': return r(kernel);
      case 'appId': return r(agreementApp);
      case 'getCurrentSettingId': return r(1n);
      case 'getSetting': return r([w.settingArbitrator, zeroAddress, '', '0x']);
      case 'getAction': return r(args[0] === actionId ? [conviction, proposalId, 1n, 1n, other, false, '0x', challengeId, true] : [zeroAddress, 0n, 0n, 0n, zeroAddress, false, '0x', 0n, false]);
      case 'getChallenge': return r(args[0] === challengeId ? [actionId, acct, 0n, '0x', 0n, w.challengeState, false, false, localId, 0n] : [0n, zeroAddress, 0n, '0x', 0n, 0, false, false, 0n, 0n]);
    }
    if (to === conviction) switch (functionName) {
      case 'kernel': return r(kernel);
      case 'appId': return r(convictionApp);
      case 'getProposal': return r([1n, false, other, 0n, 0n, 0n, args[0] === proposalId ? w.proposalAction : 0n, 4, other, 0n]);
    }
    if (to === kernel && functionName === 'getApp') return r(args[1] === agreementApp ? agreementImpl : args[1] === convictionApp ? convictionImpl : zeroAddress);
    if (to === adapter || to === strangerAdapter) switch (functionName) {
      case 'core': return r(core);
      case 'agreement': return r(agreement);
      case 'honey': return r(honey);
      case 'disputes': return r(args[0] === localId ? [w.mappedCore, 0n, true, false] : [0n, 0n, false, false]);
      case 'agreementDisputeByCore': return r(args[0] === w.mappedCore ? localId : 0n);
    }
    throw Error(`Unexpected call ${to}.${functionName}`);
  }
  const client = createPublicClient({ transport: custom({
    async request({ method, params = [] }: { method: string; params?: unknown[] }) {
      switch (method) {
        case 'eth_chainId': return '0x7a69';
        case 'eth_getBlockByNumber': {
          const n = at(params[0]);
          const hash = n === src.blockNumber ? src.blockHash : n === fork.blockNumber ? fork.blockHash : n === head.number ? head.hash : null;
          if (!hash) return null;
          return { number: toHex(n), hash, timestamp: toHex(n === head.number ? head.timestamp : 1n), parentHash: h('0'), transactions: [] };
        }
        case 'eth_getCode': return (params[0] as string).toLowerCase() === rng ? initial.code : '0x6080604052';
        case 'eth_getStorageAt':
          expect((params[0] as string).toLowerCase()).toBe(core);
          return padHex(coreImpl);
        case 'eth_call': case 'eth_estimateGas': {
          const data = execute(structuredClone(initial), params[0] as Call, at(params[1]));
          return method === 'eth_call' ? data : '0x15f90';
        }
        case 'eth_simulateV1': {
          const { blockStateCalls } = params[0] as { blockStateCalls: { calls: Call[] }[] };
          const w = structuredClone(initial);
          return blockStateCalls.map(({ calls }) => ({ number: toHex(head.number + 1n), hash: h('e'), timestamp: toHex(head.timestamp), calls: calls.map(call => {
            try { return { status: '0x1', gasUsed: '0x15f90', logs: [], returnData: execute(w, call, at(params[1])) }; }
            catch (e) { return { status: '0x0', gasUsed: '0x0', logs: [], returnData: '0x', error: { code: 3, message: (e as Error).message } }; }
          }) }));
        }
        default: throw Error('Unexpected method ' + method);
      }
    }
  }, { retryCount: 0 }) });
  return { client, seen };
}

const check = (intent: unknown, w: World, o: { privateFork?: PrivateForkBinding | null; from?: Address } = {}) => {
  const { client, seen } = rpc(w);
  const privateFork = o.privateFork === undefined ? pf() : o.privateFork;
  return checkTransaction({ intent, from: o.from ?? acct, deployment, gasCap: 3_000_000n, reader: checkReader(client as never, deployment), ...(privateFork ? { privateFork } : {}) })
    .then(tx => ({ tx, seen, error: undefined }), (e: Error) => ({ tx: undefined, seen, error: e.message }));
};
const log = (address: Address, eventName: 'NewPhase' | 'Draw' | 'NewPeriod', args: Record<string, unknown>) => {
  const inputs = events.find(e => e.name === eventName)!.inputs.filter(i => !('indexed' in i && i.indexed));
  return { address, topics: encodeEventTopics({ abi: events, eventName, args } as never) as Hex[], data: encodeAbiParameters(inputs, inputs.map(i => args[i.name!]) as never) };
};
const receipt = (tx: CheckedTransaction, logs: ReturnType<typeof log>[], status: 'success' | 'reverted' = 'success') => { try { checkReceipt(tx, deployment, { status, logs }); return 'ok'; } catch (e) { return (e as Error).message; } };
const drawLog = (vote: bigint, o: { id?: bigint; round?: bigint; from?: Address } = {}) => log(o.from ?? core, 'Draw', { _address: a('a'), _disputeID: o.id ?? coreId, _roundID: o.round ?? 0n, _voteID: vote });

describe('global passPhase through the real reader (court-wide, not tied to a case)', () => {
  it('staking -> generating: pinned module target, case-free calldata, simulated 0 -> 1, NewPhase(1) from the module', async () => {
    const { tx, seen, error } = await check({ kind: 'court.passPhase', phase: '0' }, base());
    expect(error).toBeUndefined();
    expect(tx).toMatchObject({ from: acct, to: sortition, contract: 'KeeperSortition', method: 'passPhase', keeperSortition: sortition, simulation: { blockHash: head.hash, status: 'success' } });
    expect(tx!.intent).toEqual({ kind: 'court.passPhase', phase: '0' });
    expect(decodeFunctionData({ abi: sortitionAbi, data: tx!.data })).toMatchObject({ functionName: 'passPhase' });
    expect(seen).toEqual(expect.arrayContaining([`0x99.rng()@${fork.blockNumber}`, `0x99.rng()@${head.number}`, `0xee.consumer()@${head.number}`, `0xee.isRandomnessReady()@${head.number}`]));
    expect(seen.some(s => /0x77\.(disputes|getRoundInfo)/.test(s) || /0x55\.getAction/.test(s))).toBe(false);
    expect(receipt(tx!, [log(sortition, 'NewPhase', { _phase: 1 })])).toBe('ok');
    expect(receipt(tx!, [log(core, 'NewPhase', { _phase: 1 })])).toBe('Receipt events do not match the intent.');
    expect(receipt(tx!, [log(sortition, 'NewPhase', { _phase: 2 })])).toBe('Receipt advanced phase 2 instead of 1.');
    expect(receipt(tx!, [])).toBe('Receipt events do not match the intent.');
    expect(receipt(tx!, [log(sortition, 'NewPhase', { _phase: 1 })], 'reverted')).toBe('Receipt failed or deployment changed.');
  });
  it('generating waits on the RNG readiness views and passes only once ready; stale phase is refused', async () => {
    expect((await check({ kind: 'court.passPhase', phase: '1' }, base({ phase: 1, readyAt: 1030n }))).error).toBe('Jury draw step is not due: waiting for randomness.');
    expect((await check({ kind: 'court.passPhase', phase: '1' }, base({ phase: 1, readyAt: 0n }))).error).toBe('Jury draw step is not due: waiting for randomness.');
    const ok = await check({ kind: 'court.passPhase', phase: '1' }, base({ phase: 1, readyAt: 990n }));
    expect(ok.error).toBeUndefined();
    expect(receipt(ok.tx!, [log(sortition, 'NewPhase', { _phase: 2 })])).toBe('ok');
    expect((await check({ kind: 'court.passPhase', phase: '0' }, base({ phase: 1, readyAt: 990n }))).error).toMatch(/^Jury draw step is not due/);
    expect((await check({ kind: 'court.passPhase', phase: '0' }, base({ lastPhaseChange: 950n }))).error).toBe('Jury draw step is not due: waiting for min-staking-time.');
    expect((await check({ kind: 'court.passPhase', phase: '0' }, base({ disputesWithoutJurors: 0n }))).error).toBe('Jury draw step is not due: no-disputes.');
  });
  it('a simulation that changes nothing is refused', async () => {
    expect((await check({ kind: 'court.passPhase', phase: '0' }, base({ noEffect: true }))).error).toBe('Expected effect mismatch for court.passPhase: before 0, after 0.');
  });
});

describe('case draw and start voting through the real reader (mapped Honey dispute only)', () => {
  const drawing = (o: Partial<World> = {}) => base({ phase: 2, ...o });
  it('draw: Honey link chain checked, drawn count rises within iterations, Draw events from the core for this case', async () => {
    const { tx, seen, error } = await check({ kind: 'case.draw', actionId: '9', coreId: '4', iterations: '2' }, drawing());
    expect(error).toBeUndefined();
    expect(tx).toMatchObject({ to: core, contract: 'KeeperCore', method: 'draw', keeperSortition: sortition });
    expect(decodeFunctionData({ abi: coreAbi, data: tx!.data })).toEqual({ functionName: 'draw', args: [4n, 2n] });
    expect(seen).toEqual(expect.arrayContaining(['0x55.getAction(9)@201', '0xcc.getProposal(11)@201', '0x55.getChallenge(5)@201', '0x66.disputes(2)@201', '0x66.agreementDisputeByCore(4)@201', '0x77.getAdditionalCourtParams(1,2)@201']));
    expect(receipt(tx!, [drawLog(0n), drawLog(1n)])).toBe('ok');
    expect(receipt(tx!, [drawLog(0n, { id: 8n })])).toBe('Receipt events do not match the intent.');
    expect(receipt(tx!, [drawLog(0n), drawLog(1n, { id: 8n })])).toBe('Receipt draw events do not match the case.');
    expect(receipt(tx!, [drawLog(0n), drawLog(1n), drawLog(2n)])).toBe('Receipt draw events do not match the case.');
    expect(receipt(tx!, [drawLog(0n), drawLog(2n)])).toBe('Receipt draw events do not match the case.');
    expect(receipt(tx!, [drawLog(0n, { from: sortition })])).toBe('Receipt events do not match the intent.');
    expect(receipt(tx!, [])).toBe('Receipt events do not match the intent.');
    expect(receipt({ ...tx!, intent: { ...tx!.intent, coreId: '8' } as never }, [drawLog(0n, { id: 8n })])).toBe('Receipt transaction does not match the intent.');
  });
  it('draw is not due outside the drawing phase, when paused, or once all seats are drawn; no-effect is refused', async () => {
    const draw = { kind: 'case.draw', actionId: '9', coreId: '4', iterations: '3' };
    expect((await check(draw, base())).error).toBe('Jury draw step is not due: pass-phase.');
    expect((await check(draw, base({ phase: 1, readyAt: 1030n }))).error).toBe('Jury draw step is not due: waiting for randomness.');
    expect((await check(draw, drawing({ paused: true }))).error).toBe('Jury draw step is not due: paused.');
    expect((await check(draw, drawing({ drawn: [a('a'), a('b'), a('c')] }))).error).toMatch(/^Jury draw step is not due/);
    expect((await check(draw, drawing({ noEffect: true }))).error).toBe('Expected effect mismatch for case.draw: before 0, after 0.');
  });
  it('start voting: round court params, all seats drawn, evidence time elapsed, NewPeriod(case, vote) from the core', async () => {
    const full = { drawn: [a('a'), a('b'), a('c')] };
    const { tx, error } = await check({ kind: 'case.startVoting', actionId: '9', coreId: '4' }, base(full));
    expect(error).toBeUndefined();
    expect(decodeFunctionData({ abi: coreAbi, data: tx!.data })).toEqual({ functionName: 'passPeriod', args: [4n] });
    expect(receipt(tx!, [log(core, 'NewPeriod', { _disputeID: 4n, _period: 2 })])).toBe('ok');
    expect(receipt(tx!, [log(core, 'NewPeriod', { _disputeID: 4n, _period: 1 })])).toBe('Receipt advanced period 1 instead of 2.');
    expect(receipt(tx!, [log(core, 'NewPeriod', { _disputeID: 8n, _period: 2 })])).toBe('Receipt events do not match the intent.');
    expect(receipt(tx!, [log(adapter, 'NewPeriod', { _disputeID: 4n, _period: 2 })])).toBe('Receipt events do not match the intent.');
    expect(receipt(tx!, [])).toBe('Receipt events do not match the intent.');
    expect((await check({ kind: 'case.startVoting', actionId: '9', coreId: '4' }, base({ ...full, lastPeriodChange: 950n }))).error).toBe('Jury draw step is not due: waiting for evidence-time.');
    expect((await check({ kind: 'case.startVoting', actionId: '9', coreId: '4' }, base({ drawn: [a('a')] }))).error).toMatch(/^Jury draw step is not due/);
    expect((await check({ kind: 'case.startVoting', actionId: '9', coreId: '4' }, base({ ...full, hiddenVotes: true }))).error).toBe('Jury draw step is not due: hidden-votes.');
    expect((await check({ kind: 'case.startVoting', actionId: '9', coreId: '4' }, base({ ...full, period: 2 }))).error).toBe('Jury draw step is not due: not-evidence.');
    expect((await check({ kind: 'case.startVoting', actionId: '9', coreId: '4' }, base({ ...full, noEffect: true }))).error).toBe('Expected effect mismatch for case.startVoting: before 0, after 0.');
  });
  it('a direct intent cannot bypass the Honey mapping', async () => {
    const mapped = 'Keeper case is not the mapped Honey dispute.';
    const draw = (o: Record<string, string> = {}) => ({ kind: 'case.draw', actionId: '9', coreId: '4', iterations: '1', ...o });
    expect((await check(draw({ coreId: '8' }), base({ phase: 2 }))).error).toBe(mapped);
    expect((await check(draw({ actionId: '10' }), base({ phase: 2 }))).error).toBe(mapped);
    expect((await check(draw(), base({ phase: 2, mappedCore: 8n }))).error).toBe(mapped);
    expect((await check(draw(), base({ phase: 2, proposalAction: 10n }))).error).toBe(mapped);
    expect((await check(draw(), base({ phase: 2, challengeState: 0 }))).error).toBe(mapped);
    expect((await check(draw(), base({ phase: 2, rounds: 2n }))).error).toBe(mapped);
    expect((await check(draw(), base({ phase: 2, arbitrated: strangerAdapter }))).error).toBe(mapped);
    expect((await check(draw(), base({ phase: 2, settingArbitrator: strangerAdapter }))).error).toBe('Agreement arbitrator mismatch.');
    expect((await check({ kind: 'case.draw', coreId: '4', iterations: '1' }, base({ phase: 2 }))).error).toBe(intentRefusal);
    expect((await check({ kind: 'case.startVoting', coreId: '4' }, base())).error).toBe(intentRefusal);
  });
});

describe('closed without trusted randomness, actor or deployment', () => {
  const intent = { kind: 'court.passPhase', phase: '0' };
  it('refuses wrong actor, public mode and unpinned, changed, re-coded or foreign-consumer RNG', async () => {
    expect((await check(intent, base(), { from: other })).error).toBe('Signing requires a validated local fork or test DAO.');
    expect((await check(intent, base(), { privateFork: null })).error).toBe('Signing requires a validated local fork or test DAO.');
    expect((await check(intent, base(), { privateFork: pf({ drawRng: undefined }) })).error).toBe('Jury draw randomness is not a supported pinned source.');
    expect((await check(intent, base(), { privateFork: pf({ drawRng: { address: rng, codeHash: h('0') } }) })).error).toBe('Jury draw randomness code does not match the pinned source.');
    expect((await check(intent, base({ code: '0x' }))).error).toBe('Jury draw randomness code does not match the pinned source.');
    expect((await check(intent, base({ rngNow: a('2') }))).error).toBe('Jury draw randomness source changed.');
    expect((await check(intent, base({ rngAtPin: a('2') }))).error).toBe('Jury draw randomness source changed.');
    expect((await check(intent, base({ consumer: other }))).error).toBe('Jury draw randomness consumer mismatch.');
    expect((await check(intent, base(), { privateFork: pf({ forkCheckpoint: { blockNumber: 200n, blockHash: h('f') } }) })).error).toBe('Signing requires a validated local fork or test DAO.');
  });
});

// reopen-staking through the real reader and the Keeper page builders (private-only drawing -> staking after ALL draws).
describe('reopen-staking through the real reader', () => {
  const reopen = { kind: 'court.passPhase', phase: '2' };
  const idle = (o: Partial<World> = {}) => base({ phase: 2, disputesWithoutJurors: 0n, ...o });
  it('drawing -> staking: same no-arg calldata to the pinned module, simulated 2 -> 0, only NewPhase(0) from the module', async () => {
    const { tx, error } = await check(reopen, idle());
    expect(error).toBeUndefined();
    expect(tx).toMatchObject({ from: acct, to: sortition, value: '0', contract: 'KeeperSortition', method: 'passPhase', keeperSortition: sortition, simulation: { blockHash: head.hash, status: 'success' } });
    expect(tx!.intent).toEqual(reopen);
    expect(decodeFunctionData({ abi: sortitionAbi, data: tx!.data })).toEqual({ functionName: 'passPhase' });
    expect(receipt(tx!, [log(sortition, 'NewPhase', { _phase: 0 })])).toBe('ok');
    expect(receipt(tx!, [log(sortition, 'NewPhase', { _phase: 3 })])).toBe('Receipt events do not match the intent.');
    expect(receipt(tx!, [log(sortition, 'NewPhase', { _phase: 1 })])).toBe('Receipt advanced phase 1 instead of 0.');
    expect(receipt(tx!, [log(core, 'NewPhase', { _phase: 0 })])).toBe('Receipt events do not match the intent.');
    expect(receipt(tx!, [])).toBe('Receipt events do not match the intent.');
    expect(receipt(tx!, [log(sortition, 'NewPhase', { _phase: 0 })], 'reverted')).toBe('Receipt failed or deployment changed.');
    expect(receipt({ ...tx!, intent: { kind: 'court.passPhase', phase: '0' } } as CheckedTransaction, [log(sortition, 'NewPhase', { _phase: 0 })])).toBe('Receipt advanced phase 0 instead of 1.');
  });
  it('queued draws refuse even when the contract timeout would allow passPhase', async () => {
    expect((await check(reopen, idle({ disputesWithoutJurors: 1n, drawTimeout: true, lastPhaseChange: 0n }))).error).toBe('Jury draw step is not due: draws-outstanding.');
    expect((await check(reopen, idle({ disputesWithoutJurors: 2n }))).error).toBe('Jury draw step is not due: draws-outstanding.');
    expect((await check(reopen, base({ disputesWithoutJurors: 0n }))).error).toBe('Jury draw step is not due: not-drawing.');
    expect((await check(reopen, base({ phase: 1, readyAt: 990n, disputesWithoutJurors: 0n }))).error).toBe('Jury draw step is not due: not-drawing.');
  });
  it('a simulation that does not return to staking is refused; phase 0/1 behaviour is unchanged', async () => {
    expect((await check(reopen, idle({ noEffect: true }))).error).toBe('Expected effect mismatch for court.passPhase: before 2, after 2.');
    expect((await check({ kind: 'court.passPhase', phase: '0' }, idle())).error).toBe('Jury draw step is not due: drawing.');
    expect((await check({ kind: 'court.passPhase', phase: '1' }, idle())).error).toBe('Jury draw step is not due: drawing.');
  });
  it('stays closed with trust off', async () => {
    expect((await check(reopen, idle(), { privateFork: null })).error).toBe('Signing requires a validated local fork or test DAO.');
    expect((await check(reopen, idle(), { from: other })).error).toBe('Signing requires a validated local fork or test DAO.');
    expect((await check(reopen, idle(), { privateFork: pf({ drawRng: undefined }) })).error).toBe('Jury draw randomness is not a supported pinned source.');
    expect((await check(reopen, idle({ rngNow: a('2') }))).error).toBe('Jury draw randomness source changed.');
    expect((await check(reopen, idle({ consumer: other }))).error).toBe('Jury draw randomness consumer mismatch.');
    expect((await check(reopen, idle({ code: '0x' }))).error).toBe('Jury draw randomness code does not match the pinned source.');
  });
});

describe('Keeper page reopen-staking discovery and preview (block-pinned, closed by default)', () => {
  const profile = (o: Partial<Profile> = {}): Profile => ({ chainId: 31337 as Profile['chainId'], honey: getAddress(honey), contracts: {}, jurySimulation: true, verifiedTestDao: true, adapter, stake: { core, courtId: '1' }, drawRng: rng, ...o });
  const deps = (w: World) => {
    const { client, seen } = rpc(w);
    const blk = { hash: head.hash, number: head.number, timestamp: head.timestamp };
    return { seen, rpc: {
      chain: async () => 31337, block: async () => blk, blockByHash: async (hash: Hex) => hash === head.hash ? blk : { hash: null, number: null, timestamp: 0n },
      call: async (call: { from?: Address; to: Address; data: Hex }, hash: Hex) => {
        if (hash !== head.hash) throw Error('unpinned');
        return client.request({ method: 'eth_call', params: [call, toHex(head.number)] } as never) as Promise<Hex>;
      } } };
  };
  const fail = (p: Promise<unknown>) => p.then(() => 'ok', (e: Error) => e.message);
  const idle = (o: Partial<World> = {}) => base({ phase: 2, disputesWithoutJurors: 0n, ...o });
  it('discovers and previews reopen-staking at a pinned block with the reviewed call', async () => {
    const { rpc: r } = deps(idle());
    expect(await discoverKeeperReopen(profile(), { account: acct, blockHash: head.hash }, r)).toEqual({ action: 'reopen-staking', block: String(head.number), blockHash: head.hash, module: sortition, phase: 2, disputesWithoutJurors: '0', available: true });
    const q = await queryKeeperAction(profile(), { account: acct, action: 'reopen-staking', blockHash: head.hash }, r);
    expect(q).toEqual({ account: acct, action: 'reopen-staking', block: String(head.number), blockHash: head.hash, phase: { from: '2', to: '0' }, disputesWithoutJurors: '0', intent: { kind: 'court.passPhase', phase: '2' },
      tx: { chainId: 31337, from: acct, to: sortition, data: encodeFunctionData({ abi: sortitionAbi, functionName: 'passPhase' }), value: '0' }, submitted: false });
  });
  it('reports and refuses while draws are queued, even after the contract timeout, and outside drawing', async () => {
    const queued = idle({ disputesWithoutJurors: 1n, drawTimeout: true, lastPhaseChange: 0n });
    expect(await discoverKeeperReopen(profile(), { account: acct }, deps(queued).rpc)).toMatchObject({ available: false, reason: 'draws-outstanding', disputesWithoutJurors: '1' });
    expect(await fail(queryKeeperAction(profile(), { account: acct, action: 'reopen-staking' }, deps(queued).rpc))).toBe('stake-not-ready');
    expect(await discoverKeeperReopen(profile(), { account: acct }, deps(base({ disputesWithoutJurors: 0n })).rpc)).toMatchObject({ available: false, reason: 'not-drawing', phase: 0 });
    expect(await fail(queryKeeperAction(profile(), { account: acct, action: 'reopen-staking' }, deps(base({ disputesWithoutJurors: 0n })).rpc))).toBe('stake-not-ready');
  });
  it('is closed by default: no verified test DAO or no trusted RNG pin, or a foreign RNG/consumer', async () => {
    for (const p of [profile({ verifiedTestDao: false }), profile({ drawRng: undefined }), profile({ jurySimulation: false })]) {
      expect(await fail(discoverKeeperReopen(p, { account: acct }, deps(idle()).rpc))).toBe('stake-not-ready');
      expect(await fail(queryKeeperAction(p, { account: acct, action: 'reopen-staking' }, deps(idle()).rpc))).toBe('stake-not-ready');
    }
    expect(await fail(queryKeeperAction(profile(), { account: acct, action: 'reopen-staking' }, deps(idle({ rngNow: a('2') })).rpc))).toBe('stake-not-ready');
    expect(await fail(queryKeeperAction(profile(), { account: acct, action: 'reopen-staking' }, deps(idle({ consumer: other })).rpc))).toBe('stake-not-ready');
    expect(await fail(queryKeeperAction(profile(), { account: acct, action: 'reopen-staking', blockHash: h('f') }, deps(idle()).rpc))).toBe('unavailable');
  });
  it('stays separate from apply-waiting and refuses unknown actions', async () => {
    expect(await fail(queryKeeperAction(profile(), { account: acct, action: 'apply-waiting' }, deps(idle()).rpc))).toBe('stake-not-ready');
    expect(await fail(queryKeeperAction(profile(), { account: acct, action: 'reopen-and-apply' as never }, deps(idle()).rpc))).toBe('stake-not-ready');
  });
});
