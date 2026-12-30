import { describe, expect, it } from 'vitest';
import {
  getAddress, createPublicClient, custom, decodeFunctionData, encodeFunctionResult, padHex, parseAbi, toHex, zeroAddress,
  type Abi, type Address, type Hex
} from 'viem';

// Public BlockhashRNG runtime observed at 49814595, 49928303 and 49976741. Verify with real viem.
const OBSERVED_RNG_CODE = '0x60806040526004361015610011575f80fd5b5f3560e01c806314d537761461027f5780633e66a647146102625780634f7b545e146102285780635257cd90146101fe5780638da5cb5b146101d7578063910f03a6146101a35780639269e38d1461017f578063a6f9dae114610133578063b4fd72961461010b578063d2d22b52146100be5763f8413b0714610092575f80fd5b346100ba575f3660031901126100ba576001546001600160a01b031633036100ba5742600255005b5f80fd5b346100ba5760203660031901126100ba576004356001600160a01b038116908190036100ba575f546001600160a01b031633036100ba57600180546001600160a01b031916919091179055005b346100ba575f3660031901126100ba576001546040516001600160a01b039091168152602090f35b346100ba5760203660031901126100ba576004356001600160a01b038116908190036100ba575f546001600160a01b031633036100ba575f80546001600160a01b031916919091179055005b346100ba575f3660031901126100ba57602061019961036f565b6040519015158152f35b346100ba575f3660031901126100ba576001546001600160a01b031633036100ba5760206101cf6102f6565b604051908152f35b346100ba575f3660031901126100ba575f546040516001600160a01b039091168152602090f35b346100ba5760203660031901126100ba576004355f526003602052602060405f2054604051908152f35b346100ba575f3660031901126100ba5760206040517f000000000000000000000000000000000000000000000000000000000000001e8152f35b346100ba575f3660031901126100ba576020600254604051908152f35b346100ba575f3660031901126100ba5760206101cf6102ba565b919082018092116102a657565b634e487b7160e01b5f52601160045260245ffd5b60025480156102f1576102ee907f000000000000000000000000000000000000000000000000000000000000001e90610299565b90565b505f90565b60025480156102f15761032a907f000000000000000000000000000000000000000000000000000000000000001e90610299565b8042106102f157805f52600360205260405f20548061036a57505f1943014381116102a65740908161035a575090565b5f5260036020528060405f205590565b905090565b60025480156102f1576103a3907f000000000000000000000000000000000000000000000000000000000000001e90610299565b4210159056fea164736f6c634300081e000a' as Hex;
const PINNED_CODE_HASH = '0xcf54f7a2a51ee9f70c2d3f139625c701ae6fe40580e67464ff016963e252623a' as Hex;

import { checkTransaction, type CheckReader, type PrivateForkBinding } from '../../src/check-transaction.js';
import { checkWebIntent, checkWebPreview } from '../../src/web/shared-policy.js';
import { buildIntent } from '../../src/intents.js';
import { adapterAbi, blockhashRngAbi, coreAbi, sortitionAbi } from '../../src/kleros-abis.js';
import { agreementAbi, agreementResolutionAbi } from '../../src/abis/agreement.js';
import { convictionVotingAbi } from '../../src/abis/convictionVoting.js';
import { disputableVotingAbi } from '../../src/abis/disputableVoting.js';
import type { Deployment } from '../../src/deployments.js';
import type { CaseDrawState, CourtDrawState } from '../../src/web/jury-draw.js';

const h = (n: string) => `0x${n.repeat(64)}` as Hex;
const a = (n: string) => `0x${n.repeat(40)}` as Address;

const SOURCE_BLOCK = 49814595n;
const SOURCE_HASH = '0x3d9b3faeeca04c5b8b0c8f140a439588b14d3ac8e6fbe596bc07fa37f5f4a0bd' as Hex;
const HEAD_BLOCK = 49976741n;
const HEAD_HASH = h('c');
const HEAD_TS = 1766600000n;

const CORE = '0x070f9b6e36d03c670873d673f05cc4cde39cd97d' as Address;
const SORTITION = '0x3dce610a102fc385237d953f0624aee8a00b4ea2' as Address;
const RNG = '0xde6368512b66956144742461ecfa10639b12f443' as Address;

const ACCT = a('1'), OTHER = a('2'), STAKING = a('3'), KERNEL = a('4'), AGREEMENT = a('5'), ADAPTER = a('6');
const CORE_IMPL = a('8'), CONVICTION = a('c'), HONEY = a('d'), DECISION = a('b');
const AGREEMENT_IMPL = a('f'), CONVICTION_IMPL = a('e'), DECISION_IMPL = `0x${'0'.repeat(39)}a` as Address;
const AGREEMENT_APP = h('d'), CONVICTION_APP = h('6'), DECISION_APP = h('7');
const ACTION_ID = 9n, CORE_ID = 4n, LOCAL_ID = 2n, CHALLENGE_ID = 5n, PROPOSAL_ID = 11n, COURT_ID = 1n, PARAMS_IDX = 2n;

const publicDeployment = (o: Record<string, unknown> = {}) => ({
  label: 'test-dao',
  chainId: 100,
  checkpoint: { blockNumber: SOURCE_BLOCK, blockHash: SOURCE_HASH },
  collateralSpender: STAKING,
  tokens: {},
  agreementArbitrators: [ADAPTER],
  contracts: {
    AgreementStaking: { address: STAKING },
    Honey: { address: HONEY },
    Agreement: { address: AGREEMENT, proxy: { kernel: KERNEL, appId: AGREEMENT_APP, implementation: AGREEMENT_IMPL } },
    ConvictionVoting: { address: CONVICTION, proxy: { kernel: KERNEL, appId: CONVICTION_APP, implementation: CONVICTION_IMPL } },
    DecisionVoting: { address: DECISION, proxy: { kernel: KERNEL, appId: DECISION_APP, implementation: DECISION_IMPL } },
    KeeperCore: { address: CORE, uupsImplementation: CORE_IMPL }
  },
  ...o
}) as unknown as Deployment;

const forkSrc = { blockNumber: 100n, blockHash: h('a') };
const forkPin = { blockNumber: 200n, blockHash: h('b') };
const forkHead = { number: 201n, hash: h('e') };
const privateDeployment = () => ({
  label: 'test-dao-fork',
  chainId: 31337,
  checkpoint: forkPin,
  sourceCheckpoint: forkSrc,
  collateralSpender: STAKING,
  tokens: {},
  agreementArbitrators: [ADAPTER],
  contracts: {
    AgreementStaking: { address: STAKING },
    Honey: { address: HONEY },
    Agreement: { address: AGREEMENT, proxy: { kernel: KERNEL, appId: AGREEMENT_APP, implementation: AGREEMENT_IMPL } },
    KeeperCore: { address: CORE, uupsImplementation: CORE_IMPL }
  }
}) as unknown as Deployment;

const privateBinding = (o: Record<string, unknown> = {}): PrivateForkBinding => ({
  mode: 'private',
  label: 'test-dao-fork',
  chainId: 31337,
  account: ACCT,
  sourceCheckpoint: forkSrc,
  forkCheckpoint: forkPin,
  drawRng: { address: RNG, codeHash: PINNED_CODE_HASH },
  ...o
}) as PrivateForkBinding;

const courtState = (o: Partial<CourtDrawState> = {}): CourtDrawState => ({
  timestamp: HEAD_TS, phase: 2, lastPhaseChange: HEAD_TS - 200n, minStakingTime: 60n,
  disputesWithoutJurors: 1n, randomnessReady: true, randomnessReadyAt: HEAD_TS - 10n, ...o
});
const caseState = (o: Partial<CaseDrawState> = {}): CaseDrawState => ({
  paused: false, pauseGraceEnd: 0n, period: 0, currentRound: 0n, drawn: 0n, nbVotes: 3n,
  lastPeriodChange: HEAD_TS - 200n, evidenceTime: 100n, hiddenVotes: false, ...o
});

type ReaderWorld = {
  chainId?: number;
  court?: CourtDrawState;
  case?: CaseDrawState;
  sortitionAtSource?: Address;
  sortitionNow?: Address;
  rngAtSource?: Address;
  rngNow?: Address;
  codeAtSource?: Hex | undefined;
  codeNow?: Hex | undefined;
  consumerAtSource?: Address;
  consumerNow?: Address;
  effects?: { before: bigint; after: bigint };
  omitSortitionRng?: boolean;
  omitRngConsumer?: boolean;
  omitJuryDrawState?: boolean;
  omitCheckHoneyCase?: boolean;
  badCaseLink?: boolean;
};

function syntheticReader(w: ReaderWorld = {}, calls: string[] = []): CheckReader {
  const hashes: Record<string, Hex> = {
    [String(SOURCE_BLOCK)]: SOURCE_HASH,
    [String(HEAD_BLOCK)]: HEAD_HASH,
    [String(forkSrc.blockNumber)]: forkSrc.blockHash,
    [String(forkPin.blockNumber)]: forkPin.blockHash,
    [String(forkHead.number)]: forkHead.hash
  };
  const isFork = w.chainId === 31337;
  const srcBlk = isFork ? forkPin.blockNumber : SOURCE_BLOCK;
  const headBlk = isFork ? forkHead : { number: HEAD_BLOCK, hash: HEAD_HASH };
  return {
    getChainId: async () => w.chainId ?? 100,
    getBlockHash: async (n: bigint) => hashes[String(n)] ?? null,
    getProxyKernel: async () => KERNEL,
    getProxyAppId: async (proxy: Address) => proxy.toLowerCase() === DECISION ? DECISION_APP : AGREEMENT_APP,
    getApp: async (_k: Address, appId: Hex) => appId === DECISION_APP ? DECISION_IMPL : AGREEMENT_IMPL,
    getUupsImplementation: async () => CORE_IMPL,
    latestBlock: async () => headBlk,
    currentAgreementArbitrator: async () => ADAPTER,
    getCode: async (addr: Address, block: bigint) => {
      calls.push(`code:${addr.toLowerCase()}:${block}`);
      if (addr.toLowerCase() === RNG) {
        if (block === srcBlk && 'codeAtSource' in w) return w.codeAtSource;
        if (block !== srcBlk && 'codeNow' in w) return w.codeNow;
        return OBSERVED_RNG_CODE;
      }
      return '0x6080';
    },
    keeperSortition: async (block: bigint) => {
      calls.push(`module:${block}`);
      return block === srcBlk ? (w.sortitionAtSource ?? SORTITION) : (w.sortitionNow ?? SORTITION);
    },
    ...(w.omitSortitionRng ? {} : {
      sortitionRng: async (_s: Address, block: bigint) => {
        calls.push(`rng:${block}`);
        return block === srcBlk ? (w.rngAtSource ?? RNG) : (w.rngNow ?? RNG);
      }
    }),
    ...(w.omitRngConsumer ? {} : {
      rngConsumer: async (_r: Address, block: bigint) => {
        calls.push(`consumer:${block}`);
        return block === srcBlk ? (w.consumerAtSource ?? SORTITION) : (w.consumerNow ?? SORTITION);
      }
    }),
    ...(w.omitCheckHoneyCase ? {} : {
      checkHoneyCase: async () => { if (w.badCaseLink) throw new Error('Keeper case is not the mapped Honey dispute.'); }
    }),
    ...(w.omitJuryDrawState ? {} : {
      juryDrawState: async (input: { coreId?: bigint }) => ({
        court: w.court ?? courtState(),
        ...(input.coreId !== undefined ? { case: w.case ?? caseState() } : {})
      })
    }),
    simulate: async () => ({ success: true, gas: 90_000n, effects: w.effects ?? { before: 0n, after: 2n } }),
    agreementArbitrator: async () => ADAPTER,
    agreementDispute: async () => LOCAL_ID,
    checkIdentityBindings: async () => undefined,
    casePeriod: async () => 2,
    checkBallotBinding: async () => undefined,
    requiredApproval: async () => ({ required: 0n, allowance: 0n })
  };
}

// Synthetic JSON-RPC PublicClient for exercising checkWebIntent / checkWebPreview -> checkReader -> checkTransaction end-to-end.
const proxyAbi = parseAbi(['function kernel() view returns (address)', 'function appId() view returns (bytes32)']);
const kernelAbi = parseAbi(['function getApp(bytes32,bytes32) view returns (address)']);
const abis: Record<string, Abi> = {
  [CORE]: coreAbi,
  [SORTITION]: sortitionAbi,
  [RNG]: blockhashRngAbi,
  [ADAPTER]: adapterAbi,
  [KERNEL]: kernelAbi,
  [AGREEMENT]: [...agreementAbi, ...agreementResolutionAbi, ...proxyAbi] as Abi,
  [CONVICTION]: [...convictionVotingAbi, ...proxyAbi] as Abi,
  [DECISION]: [...disputableVotingAbi, ...proxyAbi] as Abi
};

type RpcWorld = {
  chainId?: number;
  phase?: number;
  drawn?: Address[];
  codeAtSource?: Hex;
  codeNow?: Hex;
  consumerAtSource?: Address;
  consumerNow?: Address;
  rngAtSource?: Address;
  rngNow?: Address;
  voteCast?: number;
};

function makePublicRpcClient(initial: RpcWorld = {}) {
  const seen: string[] = [];
  const at = (tag: unknown) => typeof tag === 'string' && tag.startsWith('0x') ? BigInt(tag) : HEAD_BLOCK;
  const chainHex = toHex(initial.chainId ?? 100);
  const jurors: Address[] = [a('a'), a('b'), a('c')];

  function execute(state: { drawn: Address[]; voteCast: number }, call: { to: Address; data: Hex }, block: bigint): Hex {
    const to = call.to.toLowerCase(), abi = abis[to];
    if (!abi) throw Error('Unexpected target ' + to);
    const { functionName, args = [] } = decodeFunctionData({ abi, data: call.data }) as { functionName: string; args?: readonly unknown[] };
    seen.push(`${to.slice(0, 6)}.${functionName}@${block}`);
    const r = (result: unknown) => encodeFunctionResult({ abi, functionName, result } as never);
    if (to === RNG) switch (functionName) {
      case 'consumer': return r(block === SOURCE_BLOCK ? (initial.consumerAtSource ?? SORTITION) : (initial.consumerNow ?? SORTITION));
      case 'isRandomnessReady': return r(true);
      case 'getRandomnessReadyTimestamp': return r(HEAD_TS - 10n);
    }
    if (to === SORTITION) switch (functionName) {
      case 'core': return r(CORE);
      case 'rng': return r(block === SOURCE_BLOCK ? (initial.rngAtSource ?? RNG) : (initial.rngNow ?? RNG));
      case 'phase': return r(initial.phase ?? 2);
      case 'lastPhaseChange': return r(HEAD_TS - 200n);
      case 'minStakingTime': return r(60n);
      case 'disputesWithoutJurors': return r(1n);
    }
    if (to === CORE) switch (functionName) {
      case 'sortitionModule': return r(SORTITION);
      case 'pinakion': return r(HONEY);
      case 'arbitrationPaused': return r(false);
      case 'arbitrationPauseGracePeriodEnd': return r(0n);
      case 'disputes': return r([COURT_ID, ADAPTER, 0, false, HEAD_TS - 200n]);
      case 'getNumberOfRounds': return r(1n);
      case 'getRoundInfo': return r({
        disputeKitID: 1n, pnkAtStakePerJuror: 0n, totalFeesForJurors: 0n, nbVotes: 3n, repartitions: 0n, pnkPenalties: 0n,
        drawnJurors: state.drawn, drawnJurorFromCourtIDs: state.drawn.map(() => COURT_ID), sumFeeRewardPaid: 0n, sumPnkRewardPaid: 0n,
        feeToken: zeroAddress, drawIterations: 0n, courtParamsIndex: PARAMS_IDX, __gap: Array(10).fill(0n)
      });
      case 'getAdditionalCourtParams': return r({ hiddenVotes: false, jurorsForCourtJump: 0n, timesPerPeriod: [100n, 0n, 0n, 0n] });
      case 'draw': {
        const start = state.drawn.length, n = Math.min(Number(args[1]), 3 - start);
        state.drawn = [...state.drawn, ...jurors.slice(start, start + n)];
        return r(BigInt(state.drawn.length));
      }
    }
    if (to === AGREEMENT) switch (functionName) {
      case 'kernel': return r(KERNEL);
      case 'appId': return r(AGREEMENT_APP);
      case 'getCurrentSettingId': return r(1n);
      case 'getSetting': return r([ADAPTER, zeroAddress, '', '0x']);
      case 'getAction': return r([CONVICTION, PROPOSAL_ID, 1n, 1n, OTHER, false, '0x', CHALLENGE_ID, true]);
      case 'getChallenge': return r([ACTION_ID, ACCT, 0n, '0x', 0n, 2, false, false, LOCAL_ID, 0n]);
    }
    if (to === CONVICTION) switch (functionName) {
      case 'kernel': return r(KERNEL);
      case 'appId': return r(CONVICTION_APP);
      case 'getProposal': return r([1n, false, OTHER, 0n, 0n, 0n, ACTION_ID, 4, OTHER, 0n]);
    }
    if (to === DECISION) switch (functionName) {
      case 'kernel': return r(KERNEL);
      case 'appId': return r(DECISION_APP);
      case 'getCastVote': return r([state.voteCast, state.voteCast ? ACCT : zeroAddress]);
      case 'vote': state.voteCast = args[1] ? 1 : 2; return '0x';
    }
    if (to === KERNEL && functionName === 'getApp') {
      return r(args[1] === AGREEMENT_APP ? AGREEMENT_IMPL : args[1] === CONVICTION_APP ? CONVICTION_IMPL : args[1] === DECISION_APP ? DECISION_IMPL : zeroAddress);
    }
    if (to === ADAPTER) switch (functionName) {
      case 'core': return r(CORE);
      case 'agreement': return r(AGREEMENT);
      case 'honey': return r(HONEY);
      case 'disputes': return r([CORE_ID, 0n, true, false]);
      case 'agreementDisputeByCore': return r(LOCAL_ID);
    }
    throw Error(`Unexpected call ${to}.${functionName}`);
  }

  const client = createPublicClient({
    transport: custom({
      async request({ method, params = [] }: { method: string; params?: unknown[] }) {
        switch (method) {
          case 'eth_chainId': return chainHex;
          case 'eth_getBlockByNumber': {
            const n = at(params[0]);
            const hash = n === SOURCE_BLOCK ? SOURCE_HASH : n === HEAD_BLOCK ? HEAD_HASH : null;
            if (!hash) return null;
            return { number: toHex(n), hash, timestamp: toHex(n === HEAD_BLOCK ? HEAD_TS : 1n), parentHash: h('0'), transactions: [] };
          }
          case 'eth_getCode': {
            const addr = (params[0] as string).toLowerCase();
            const blk = at(params[1]);
            if (addr === RNG) return blk === SOURCE_BLOCK ? (initial.codeAtSource ?? OBSERVED_RNG_CODE) : (initial.codeNow ?? OBSERVED_RNG_CODE);
            return '0x6080604052';
          }
          case 'eth_getStorageAt': return padHex(CORE_IMPL);
          case 'eth_call': case 'eth_estimateGas': {
            const data = execute({ drawn: [...(initial.drawn ?? [])], voteCast: initial.voteCast ?? 0 }, params[0] as { to: Address; data: Hex }, at(params[1]));
            return method === 'eth_call' ? data : '0x15f90';
          }
          case 'eth_simulateV1': {
            const { blockStateCalls } = params[0] as { blockStateCalls: { calls: { to: Address; data: Hex }[] }[] };
            const state = { drawn: [...(initial.drawn ?? [])], voteCast: initial.voteCast ?? 0 };
            return blockStateCalls.map(({ calls }) => ({
              number: toHex(HEAD_BLOCK + 1n), hash: h('e'), timestamp: toHex(HEAD_TS),
              calls: calls.map(call => {
                try { return { status: '0x1', gasUsed: '0x15f90', logs: [], returnData: execute(state, call, at(params[1])) }; }
                catch (e) { return { status: '0x0', gasUsed: '0x0', logs: [], returnData: '0x', error: { code: 3, message: (e as Error).message } }; }
              })
            }));
          }
          default: throw Error('Unexpected method ' + method);
        }
      }
    }, { retryCount: 0 })
  });
  return { client, seen };
}

const drawIntent = { kind: 'case.draw' as const, actionId: String(ACTION_ID), coreId: String(CORE_ID), iterations: '2' };
const startVotingIntent = { kind: 'case.startVoting' as const, actionId: String(ACTION_ID), coreId: String(CORE_ID) };

describe('public test-dao case.draw check (checkTransaction)', () => {
  it('allows case.draw on the reviewed public test-dao ONLY with explicit publicCourt: web opt-in, checking source AND now', async () => {
    const calls: string[] = [];
    const checked = await checkTransaction({
      intent: drawIntent, from: ACCT, deployment: publicDeployment(), gasCap: 3_000_000n,
      reader: syntheticReader({}, calls), publicCourt: 'web'
    });
    expect(checked).toMatchObject({
      deployment: 'test-dao', from: ACCT, to: CORE, contract: 'KeeperCore', method: 'draw',
      keeperSortition: SORTITION, simulation: { blockNumber: String(HEAD_BLOCK), blockHash: HEAD_HASH, status: 'success' }
    });
    expect(calls).toEqual(expect.arrayContaining([
      `module:${SOURCE_BLOCK}`, `module:${HEAD_BLOCK}`,
      `rng:${SOURCE_BLOCK}`, `rng:${HEAD_BLOCK}`,
      `code:${RNG}:${SOURCE_BLOCK}`, `code:${RNG}:${HEAD_BLOCK}`,
      `consumer:${SOURCE_BLOCK}`, `consumer:${HEAD_BLOCK}`
    ]));
  });

  it('allows case.startVoting on verified public court opt-in and refuses without opt-in', async () => {
    const readyToStart = syntheticReader({ case: caseState({ drawn: 3n }), effects: { before: 0n, after: 2n } });
    await expect(checkTransaction({
      intent: startVotingIntent, from: ACCT, deployment: publicDeployment(), gasCap: 3_000_000n,
      reader: readyToStart, publicCourt: 'web'
    })).resolves.toMatchObject({ deployment: 'test-dao', method: 'passPeriod' });
    await expect(checkTransaction({
      intent: startVotingIntent, from: ACCT, deployment: publicDeployment(), gasCap: 3_000_000n,
      reader: readyToStart
    })).rejects.toThrow('Jury draw steps are only available on a verified court binding.');
  });

  it('refuses missing opt-in (CLI/direct callers) and unpinned public deployments', async () => {
    await expect(checkTransaction({
      intent: drawIntent, from: ACCT, deployment: publicDeployment(), gasCap: 3_000_000n, reader: syntheticReader()
    })).rejects.toThrow('Jury draw steps are only available on a verified court binding.');
    await expect(checkTransaction({
      intent: drawIntent, from: ACCT,
      deployment: publicDeployment({ checkpoint: { blockNumber: SOURCE_BLOCK, blockHash: h('f') } }),
      gasCap: 3_000_000n, reader: syntheticReader(), publicCourt: 'web'
    })).rejects.toThrow('Test DAO source block hash mismatch.');
    await expect(checkTransaction({
      intent: drawIntent, from: ACCT,
      deployment: publicDeployment({ contracts: { ...publicDeployment().contracts, KeeperCore: { address: OTHER, uupsImplementation: CORE_IMPL } } }),
      gasCap: 3_000_000n, reader: syntheticReader(), publicCourt: 'web'
    })).rejects.toThrow('Jury draw steps are only available on a verified court binding.');
  });

  it('allows whole-court passPhase (phases 0, 1 and reopen phase 2) on verified public court opt-in', async () => {
    const cases: Array<{ phase: '0' | '1' | '2'; before: bigint; after: bigint; disputes: bigint; lastPhaseChange?: bigint; randomnessReady?: boolean }> = [
      { phase: '0', before: 0n, after: 1n, disputes: 1n, lastPhaseChange: 0n },
      { phase: '1', before: 1n, after: 2n, disputes: 1n, randomnessReady: true },
      { phase: '2', before: 2n, after: 0n, disputes: 0n },
    ];
    for (const c of cases) {
      await expect(checkTransaction({
        intent: { kind: 'court.passPhase', phase: c.phase }, from: ACCT, deployment: publicDeployment(), gasCap: 3_000_000n,
        reader: syntheticReader({
          court: courtState({
            phase: Number(c.phase),
            disputesWithoutJurors: c.disputes,
            ...(c.lastPhaseChange !== undefined ? { lastPhaseChange: c.lastPhaseChange } : {}),
            ...(c.randomnessReady !== undefined ? { randomnessReady: c.randomnessReady } : {}),
          }),
          effects: { before: c.before, after: c.after },
        }),
        publicCourt: 'web'
      })).resolves.toMatchObject({ deployment: 'test-dao', method: 'passPhase' });
    }
  });

  it('refuses altered module, rng, code or consumer at EITHER source checkpoint OR current block', async () => {
    const run = (w: ReaderWorld) => checkTransaction({
      intent: drawIntent, from: ACCT, deployment: publicDeployment(), gasCap: 3_000_000n,
      reader: syntheticReader(w), publicCourt: 'web'
    });
    await expect(run({ sortitionAtSource: OTHER })).rejects.toThrow('Keeper module mismatch.');
    await expect(run({ sortitionNow: OTHER })).rejects.toThrow('Keeper module mismatch.');
    await expect(run({ sortitionAtSource: OTHER, sortitionNow: OTHER })).rejects.toThrow('Keeper module mismatch.');
    await expect(run({ rngAtSource: OTHER })).rejects.toThrow('Jury draw randomness source changed.');
    await expect(run({ rngNow: OTHER })).rejects.toThrow('Jury draw randomness source changed.');
    await expect(run({ codeAtSource: '0xdead' as Hex })).rejects.toThrow('Jury draw randomness code does not match the pinned source.');
    await expect(run({ codeNow: '0xdead' as Hex })).rejects.toThrow('Jury draw randomness code does not match the pinned source.');
    await expect(run({ codeAtSource: '0x' as Hex })).rejects.toThrow('Jury draw randomness code does not match the pinned source.');
    await expect(run({ codeNow: undefined })).rejects.toThrow('Jury draw randomness code does not match the pinned source.');
    await expect(run({ consumerAtSource: OTHER })).rejects.toThrow('Jury draw randomness consumer mismatch.');
    await expect(run({ consumerNow: OTHER })).rejects.toThrow('Jury draw randomness consumer mismatch.');
    await expect(run({ badCaseLink: true })).rejects.toThrow('Keeper case is not the mapped Honey dispute.');
  });

  it('fails closed when optional CheckReader methods are absent or chain/label is wrong', async () => {
    for (const w of [{ omitSortitionRng: true }, { omitRngConsumer: true }, { omitJuryDrawState: true }] as ReaderWorld[]) {
      await expect(checkTransaction({
        intent: drawIntent, from: ACCT, deployment: publicDeployment(), gasCap: 3_000_000n,
        reader: syntheticReader(w), publicCourt: 'web'
      })).rejects.toThrow('Jury draw randomness is not a supported pinned source.');
    }
    await expect(checkTransaction({
      intent: drawIntent, from: ACCT, deployment: publicDeployment(), gasCap: 3_000_000n,
      reader: syntheticReader({ omitCheckHoneyCase: true }), publicCourt: 'web'
    })).rejects.toThrow('Keeper case binding is unavailable.');
    await expect(checkTransaction({
      intent: drawIntent, from: ACCT, deployment: publicDeployment(), gasCap: 3_000_000n,
      reader: syntheticReader({ chainId: 31337 }), publicCourt: 'web'
    })).rejects.toThrow('Deployment chain ID mismatch.');
    await expect(checkTransaction({
      intent: drawIntent, from: ACCT, deployment: publicDeployment({ label: 'production' }), gasCap: 3_000_000n,
      reader: syntheticReader(), publicCourt: 'web'
    })).rejects.toThrow('Signing requires a validated local fork or test DAO.');
  });
});

describe('checkWebIntent and checkWebPreview opt-in boundary (real checkReader over synthetic RPC)', () => {
  it('checkWebIntent and checkWebPreview allow public case.draw ONLY with publicCourt: web and refuse without it', async () => {
    const dep = publicDeployment();
    const { client, seen } = makePublicRpcClient();
    await expect(checkWebIntent({ client, deployment: dep }, ACCT, drawIntent))
      .rejects.toThrow('Jury draw steps are only available on a verified court binding.');
    const checked = await checkWebIntent({ client, deployment: dep, publicCourt: 'web' }, ACCT, drawIntent);
    expect(checked).toMatchObject({ deployment: 'test-dao', to: CORE, method: 'draw', keeperSortition: getAddress(SORTITION) });
    expect(decodeFunctionData({ abi: coreAbi, data: checked.data })).toEqual({ functionName: 'draw', args: [CORE_ID, 2n] });
    expect(seen).toEqual(expect.arrayContaining([
      `${RNG.slice(0, 6)}.consumer@${SOURCE_BLOCK}`, `${RNG.slice(0, 6)}.consumer@${HEAD_BLOCK}`,
      `${SORTITION.slice(0, 6)}.rng@${SOURCE_BLOCK}`, `${SORTITION.slice(0, 6)}.rng@${HEAD_BLOCK}`
    ]));

    const built = buildIntent(drawIntent, { keeper: CORE });
    const previewInput = { tx: { chainId: 100, from: ACCT, to: CORE, data: built.data, value: '0' } };
    await expect(checkWebPreview({ client, deployment: dep }, ACCT, drawIntent, previewInput))
      .rejects.toThrow('Jury draw steps are only available on a verified court binding.');
    const preview = await checkWebPreview({ client, deployment: dep, publicCourt: 'web' }, ACCT, drawIntent, previewInput);
    expect(preview.simulation).toBe('success');
    expect(preview.tx).toMatchObject({ deployment: 'test-dao', contract: 'KeeperCore', method: 'draw' });
  });

  it('checkWebIntent refuses public altered code and wrong chain, and allows passPhase without opt-in refusal', async () => {
    const dep = publicDeployment();
    await expect(checkWebIntent({ client: makePublicRpcClient({ codeAtSource: '0xdead' as Hex }).client, deployment: dep, publicCourt: 'web' }, ACCT, drawIntent))
      .rejects.toThrow('Jury draw randomness code does not match the pinned source.');
    await expect(checkWebIntent({ client: makePublicRpcClient({ chainId: 1 }).client, deployment: dep, publicCourt: 'web' }, ACCT, drawIntent))
      .rejects.toThrow('Deployment chain ID mismatch.');
    await expect(checkWebIntent({ client: makePublicRpcClient().client, deployment: dep }, ACCT, { kind: 'court.passPhase', phase: '0' }))
      .rejects.toThrow('Jury draw steps are only available on a verified court binding.');
  });

  it('leaves private fork (including startVoting and passPhase) and normal public intents unaffected', async () => {
    // Private fork: case.draw, case.startVoting and court.passPhase all continue to work as before.
    const pf = privateBinding();
    const forkDep = privateDeployment();
    await expect(checkTransaction({
      intent: drawIntent, from: ACCT, deployment: forkDep, gasCap: 3_000_000n,
      reader: syntheticReader({ chainId: 31337 }), privateFork: pf
    })).resolves.toMatchObject({ deployment: 'test-dao-fork', method: 'draw' });
    await expect(checkTransaction({
      intent: startVotingIntent, from: ACCT, deployment: forkDep, gasCap: 3_000_000n,
      reader: syntheticReader({ chainId: 31337, case: caseState({ drawn: 3n }), effects: { before: 0n, after: 2n } }), privateFork: pf
    })).resolves.toMatchObject({ deployment: 'test-dao-fork', method: 'passPeriod' });
    await expect(checkTransaction({
      intent: { kind: 'court.passPhase', phase: '2' }, from: ACCT, deployment: forkDep, gasCap: 3_000_000n,
      reader: syntheticReader({ chainId: 31337, court: courtState({ phase: 2, disputesWithoutJurors: 0n }), effects: { before: 2n, after: 0n } }), privateFork: pf
    })).resolves.toMatchObject({ deployment: 'test-dao-fork', method: 'passPhase' });

    // Normal public test-dao intent works identically with or without publicCourt: 'web'.
    const { client } = makePublicRpcClient();
    const vote = { kind: 'decision.vote' as const, voteId: '1', supports: true };
    await expect(checkWebIntent({ client, deployment: publicDeployment() }, ACCT, vote))
      .resolves.toMatchObject({ deployment: 'test-dao', contract: 'DecisionVoting', method: 'vote' });
    await expect(checkWebIntent({ client, deployment: publicDeployment(), publicCourt: 'web' }, ACCT, vote))
      .resolves.toMatchObject({ deployment: 'test-dao', contract: 'DecisionVoting', method: 'vote' });
  });
});
