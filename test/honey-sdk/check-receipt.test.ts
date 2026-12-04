import { describe, expect, it } from 'vitest';
import { encodeAbiParameters, encodeEventTopics, parseAbi, type Address, type Hex } from 'viem';
import { disputableVotingAbi } from '../../src/abis/disputableVoting.js';
import { buildIntent } from '../../src/intents.js';
import { checkReceipt } from '../../src/check-receipt.js';
import type { CheckedTransaction } from '../../src/check-transaction.js';
import { LOCAL_FORK_SOURCE, type Deployment } from '../../src/deployments.js';
const address = (n: string) => `0x${n.repeat(40)}` as Address;
const tx: CheckedTransaction = { deployment: 'local-fork', from: address('1'), to: address('2'), data: buildIntent({ kind: 'decision.vote', voteId: '3', supports: true }, { collateral: address('4') }).data, value: '0', intent: { kind: 'decision.vote', voteId: '3', supports: true }, contract: 'DecisionVoting', method: 'vote', simulation: { blockNumber: '1', blockHash: `0x${'1'.repeat(64)}` as Hex, gas: '100', status: 'success' } };
const d: Deployment = { label: 'local-fork', chainId: 31337, checkpoint: { blockNumber: LOCAL_FORK_SOURCE.blockNumber + 1n, blockHash: `0x${'1'.repeat(64)}` }, sourceCheckpoint: LOCAL_FORK_SOURCE, contracts: { DecisionVoting: { address: address('2'), proxy: { kernel: address('8'), appId: `0x${'2'.repeat(64)}`, implementation: address('9') } }, Collateral: { address: address('4') } }, agreementArbitrators: [address('7')], collateralSpender: address('4') };
const topics = encodeEventTopics({ abi: disputableVotingAbi, eventName: 'CastVote', args: { voteId: 3n, voter: address('1') } }) as [Hex, ...Hex[]];
const data = encodeAbiParameters([{ type: 'bool' }, { type: 'address' }], [true, address('1')]);
describe('receipt check', () => {
  it('checks the Agreement retrieval receipt and empty data', () => {
    const intent = {kind:'agreement.retrieve' as const,amount:'9'};
    const action = {...tx,to:address('5'),contract:'AgreementStaking',method:'unstake',intent,data:buildIntent(intent,{}).data};
    const deployment: Deployment = {...d,contracts:{...d.contracts,AgreementStaking:{address:address('5')}}};
    const abi = parseAbi(['event Unstaked(address indexed user,uint256 amount,uint256 total,bytes data)']);
    const topics = encodeEventTopics({abi,eventName:'Unstaked',args:{user:tx.from}}) as [Hex,...Hex[]];
    const log = (amount:bigint) => ({address:address('5'),topics,data:encodeAbiParameters([{type:'uint256'},{type:'uint256'},{type:'bytes'}],[amount,0n,'0x'])});
    expect(() => checkReceipt(action,deployment,{status:'success',logs:[log(9n)]})).not.toThrow();
    expect(() => checkReceipt(action,deployment,{status:'success',logs:[log(8n)]})).toThrow('do not match');
  });
  it('matches the Keeper stake event and empty data', () => {
    const intent = { kind: 'legacyKeeper.stake' as const, keeper: tx.from, amount: '9', data: '0x' as Hex };
    const action = { ...tx, to: address('5'), contract: 'LegacyKeeperRegistry', method: 'stakeFor', intent, data: buildIntent(intent, {}).data };
    const deployment: Deployment = { ...d, contracts: { ...d.contracts, LegacyKeeperRegistry: { address: address('5') } } };
    const abi = parseAbi(['event Staked(address indexed user,uint256 amount,uint256 total,bytes data)']);
    const topics = encodeEventTopics({ abi, eventName: 'Staked', args: { user: tx.from } }) as [Hex, ...Hex[]];
    const log = (data: Hex) => ({ address: address('5'), topics, data: encodeAbiParameters([{ type: 'uint256' }, { type: 'uint256' }, { type: 'bytes' }], [9n, 9n, data]) });
    expect(() => checkReceipt(action, deployment, { status: 'success', logs: [log('0x')] })).not.toThrow();
    expect(() => checkReceipt(action, deployment, { status: 'success', logs: [log('0x12')] })).toThrow('do not match');
  });
  it('matches a legacy Keeper approval to the pinned funding spender', () => {
    const intent = { kind: 'token.legacyApproval' as const, token: address('b'), amount: '9' };
    const fundingIntent = { kind: 'legacyKeeper.stake' as const, keeper: tx.from, amount: '9', data: '0x' as Hex };
    const action = { ...tx, to: address('b'), contract: 'SwapToken', method: 'approve', intent, fundingIntent, data: buildIntent(intent, { legacySpender: address('5') }).data };
    const deployment: Deployment = { ...d, tokens: { HNY: address('b') }, contracts: { ...d.contracts, LegacyKeeperRegistry: { address: address('5') } } };
    const abi = parseAbi(['event Approval(address indexed owner,address indexed spender,uint256 value)']);
    const topics = encodeEventTopics({ abi, eventName: 'Approval', args: { owner: tx.from, spender: address('5') } }) as [Hex, ...Hex[]];
    const log = { address: address('b'), topics, data: encodeAbiParameters([{ type: 'uint256' }], [9n]) };
    expect(() => checkReceipt(action, deployment, { status: 'success', logs: [log] })).not.toThrow();
    const wrong = encodeEventTopics({ abi, eventName: 'Approval', args: { owner: tx.from, spender: address('6') } }) as [Hex, ...Hex[]];
    expect(() => checkReceipt(action, deployment, { status: 'success', logs: [{ ...log, topics: wrong }] })).toThrow('do not match');
  });
  it('matches a Keeper commitment and signer', () => {
    const commitment = `0x${'2'.repeat(64)}` as Hex;
    const intent = { kind: 'legacyKeeper.commit' as const, voteId: '4', commitment };
    const action = { ...tx, to: address('5'), contract: 'LegacyVoting', method: 'commit', intent, data: buildIntent(intent, {}).data };
    const deployment: Deployment = { ...d, contracts: { ...d.contracts, LegacyVoting: { address: address('5') } } };
    const abi = parseAbi(['event VoteCommitted(uint256 indexed voteId,address indexed voter,bytes32 commitment)']);
    const topics = encodeEventTopics({ abi, eventName: 'VoteCommitted', args: { voteId: 4n, voter: tx.from } }) as [Hex, ...Hex[]];
    const log = { address: address('5'), topics, data: encodeAbiParameters([{ type: 'bytes32' }], [commitment]) };
    expect(() => checkReceipt(action, deployment, { status: 'success', logs: [log] })).not.toThrow();
    expect(() => checkReceipt(action, deployment, { status: 'success', logs: [{ ...log, data: encodeAbiParameters([{ type: 'bytes32' }], [`0x${'3'.repeat(64)}`]) }] })).toThrow('do not match');
  });
  it('checks the maximum number of Disputes clock transitions', () => {
    const intent = { kind: 'legacyKeeper.advanceClock' as const, maxTransitions: '2' };
    const action = { ...tx, to: address('5'), contract: 'LegacyDisputes', method: 'heartbeat', intent, data: buildIntent(intent, {}).data };
    const deployment: Deployment = { ...d, contracts: { ...d.contracts, LegacyDisputes: { address: address('5') } } };
    const abi = parseAbi(['event Heartbeat(uint64 previousTermId,uint64 currentTermId)']);
    const topics = encodeEventTopics({ abi, eventName: 'Heartbeat' }) as [Hex, ...Hex[]];
    const log = (end: bigint) => ({ address: address('5'), topics, data: encodeAbiParameters([{ type: 'uint64' }, { type: 'uint64' }], [1n, end]) });
    expect(() => checkReceipt(action, deployment, { status: 'success', logs: [log(3n)] })).not.toThrow();
    expect(() => checkReceipt(action, deployment, { status: 'success', logs: [log(4n)] })).toThrow('do not match');
  });
  it('matches legacy Keeper activation and amount', () => {
    const intent = { kind: 'legacyKeeper.activate' as const, amount: '9' };
    const action = { ...tx, to: address('5'), contract: 'LegacyKeeperRegistry', method: 'activate', intent, data: buildIntent(intent, {}).data };
    const deployment: Deployment = { ...d, contracts: { ...d.contracts, LegacyKeeperRegistry: { address: address('5') } } };
    const abi = parseAbi(['event JurorActivated(address indexed juror,uint64 fromTermId,uint256 amount,address sender)']);
    const topics = encodeEventTopics({ abi, eventName: 'JurorActivated', args: { juror: tx.from } }) as [Hex, ...Hex[]];
    const eventData = encodeAbiParameters([{ type: 'uint64' }, { type: 'uint256' }, { type: 'address' }], [1n, 9n, tx.from]);
    expect(() => checkReceipt(action, deployment, { status: 'success', logs: [{ address: address('5'), topics, data: eventData }] })).not.toThrow();
    expect(() => checkReceipt(action, deployment, { status: 'success', logs: [] })).toThrow('do not match');
  });
  it('requires matching input and output token transfers for a swap', () => {
    const intent = { kind: 'swap.exactInput' as const, amount: '10', limit: '5', path: [address('b'), address('c')], recipient: address('1'), deadline: '100' };
    const swap = { ...tx, to: address('a'), contract: 'SwapRouter', method: 'swapExactTokensForTokens', intent, data: buildIntent(intent, {}).data };
    const deployment: Deployment = { ...d, tokens: { ONE: address('b'), TWO: address('c') }, contracts: { ...d.contracts, SwapRouter: { address: address('a') } } };
    const abi = parseAbi(['event Transfer(address indexed from,address indexed to,uint256 value)']);
    const transfer = (token: Address, from: Address, to: Address, amount: bigint) => ({ address: token, topics: encodeEventTopics({ abi, eventName: 'Transfer', args: { from, to } }) as [Hex, ...Hex[]], data: encodeAbiParameters([{ type: 'uint256' }], [amount]) });
    const input = transfer(address('b'), tx.from, address('e'), 10n), output = transfer(address('c'), address('e'), tx.from, 5n);
    expect(() => checkReceipt(swap, deployment, { status: 'success', logs: [input, output] })).not.toThrow();
    expect(() => checkReceipt(swap, deployment, { status: 'success', logs: [output] })).toThrow('input transfer');
    expect(() => checkReceipt(swap, deployment, { status: 'success', logs: [input, transfer(address('c'), address('e'), tx.from, 4n)] })).toThrow('do not match');
  });
  it('accepts Keeper staking events only from the pinned module', () => {
    const keeper = { ...tx, to: address('5'), contract: 'KeeperCore', method: 'setStake', intent: { kind: 'keeper.stake' as const, courtId: '1', target: '9' }, keeperSortition: address('6') };
    keeper.data = buildIntent(keeper.intent, { collateral: address('4') }).data;
    const deployment: Deployment = { ...d, contracts: { ...d.contracts, KeeperCore: { address: keeper.to, uupsImplementation: address('9') } } };
    const abi = parseAbi(['event StakeDelayed(address indexed _address,uint96 indexed _courtID,uint256 _amount)']);
    const topics = encodeEventTopics({ abi, eventName: 'StakeDelayed', args: { _address: tx.from, _courtID: 1n } }) as [Hex, ...Hex[]];
    const data = encodeAbiParameters([{ type: 'uint256' }], [9n]);
    expect(() => checkReceipt(keeper, deployment, { status: 'success', logs: [{ address: address('6'), topics, data }] })).not.toThrow();
    expect(() => checkReceipt(keeper, deployment, { status: 'success', logs: [{ address: address('7'), topics, data }] })).toThrow('do not match');
  });
  it('matches the expected next Disputes period', () => {
    const caseTx = { ...tx, to: address('5'), contract: 'KeeperCore', method: 'passPeriod', intent: { kind: 'case.openAppeal' as const, coreId: '3' } };
    caseTx.data = buildIntent(caseTx.intent, { collateral: address('4') }).data;
    const deployment: Deployment = { ...d, contracts: { ...d.contracts, KeeperCore: { address: caseTx.to, uupsImplementation: address('9') } } };
    const abi = parseAbi(['event NewPeriod(uint256 indexed _disputeID,uint8 _period)']);
    const topics = encodeEventTopics({ abi, eventName: 'NewPeriod', args: { _disputeID: 3n } }) as [Hex, ...Hex[]];
    expect(() => checkReceipt(caseTx, deployment, { status: 'success', logs: [{ address: caseTx.to, topics, data: encodeAbiParameters([{ type: 'uint8' }], [3]) }] })).not.toThrow();
    expect(() => checkReceipt(caseTx, deployment, { status: 'success', logs: [{ address: caseTx.to, topics, data: encodeAbiParameters([{ type: 'uint8' }], [4]) }] })).toThrow('do not match');
  });
  it('requires a matching event emitted by the intended contract', () => {
    expect(() => checkReceipt(tx, d, { status: 'success', logs: [{ address: tx.to, topics, data }] })).not.toThrow();
    expect(() => checkReceipt(tx, d, { status: 'success', logs: [{ address: address('3'), topics, data }] })).toThrow('do not match');
    expect(() => checkReceipt(tx, d, { status: 'reverted', logs: [] })).toThrow('Receipt failed');
  });
});
