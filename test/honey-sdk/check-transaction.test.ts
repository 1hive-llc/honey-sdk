import { describe, expect, it } from 'vitest';
import type { Address, Hex } from 'viem';
import { checkTransaction, type CheckReader } from '../../src/check-transaction.js';
import { LOCAL_FORK_SOURCE, type Deployment } from '../../src/deployments.js';
import { buildIntent } from '../../src/intents.js';
import { webIntentNeedsLegacy } from '../../src/web/shared-policy.js';
const address = (x: string) => `0x${x.repeat(40)}` as Address;
const hash = (x: string) => `0x${x.repeat(64)}` as Hex;
const deployment: Deployment = { label: 'local-fork', chainId: 31337, checkpoint: { blockNumber: LOCAL_FORK_SOURCE.blockNumber + 1n, blockHash: hash('1') }, sourceCheckpoint: LOCAL_FORK_SOURCE, contracts: { DecisionVoting: { address: address('2'), proxy: { kernel: address('3'), appId: hash('4'), implementation: address('5') } }, Honey: { address: address('7') }, ConvictionVoting: { address: address('b'), proxy: { kernel: address('3'), appId: hash('4'), implementation: address('5') } }, Agreement: { address: address('a'), proxy: { kernel: address('3'), appId: hash('4'), implementation: address('5') } } }, agreementArbitrators: [address('6')], collateralSpender: address('7') };
const reader: CheckReader = { async getChainId() { return 31337; }, async getBlockHash(block) { return block === LOCAL_FORK_SOURCE.blockNumber ? LOCAL_FORK_SOURCE.blockHash : hash(block === LOCAL_FORK_SOURCE.blockNumber + 1n ? '1' : '2'); }, async getCode() { return '0x6001'; }, async getProxyKernel() { return address('3'); }, async getProxyAppId() { return hash('4'); }, async getApp() { return address('5'); }, async getUupsImplementation() { return address('5'); }, async latestBlock() { return { number: LOCAL_FORK_SOURCE.blockNumber + 2n, hash: hash('2') }; }, async simulate() { return { success: true, gas: 100n, effects: { before: 0n, after: 1n } }; }, async agreementArbitrator() { return address('6'); }, async agreementDispute() { return 1n; }, async keeperSortition() { return address('9'); }, async checkKeeperIncrease() {}, async checkIdentityBindings() {}, async casePeriod() { return 2; }, async checkBallotBinding() {}, async requiredApproval() { return { required: 10n, allowance: 0n }; } };
const input = { intent: { kind: 'decision.vote', voteId: '1', supports: true }, from: address('8'), deployment, gasCap: 1000n, reader };
describe('shared transaction check', () => {
  it('requires the first exact collateral step and its funded action', async () => {
    const d = {...deployment,contracts:{...deployment.contracts,AgreementStaking:{address:address('c')}}};
    const parent = {kind:'conviction.addSignalingProposal' as const,title:'Signal',link:'0x1234' as Hex};
    const approval = {kind:'token.approve' as const,funding:'agreement.staking' as const,amount:'10'};
    const built = buildIntent(approval,{collateral:d.collateralSpender,agreementStake:address('c')});
    const r = {...reader,async proposalSequence() {return {steps:[{intent:approval,to:address('7'),data:built.data,gas:100n}],collateral:10n};}};
    await expect(checkTransaction({...input,deployment:d,reader:r,intent:approval,fundingIntent:parent})).resolves.toMatchObject({fundingIntent:parent});
    await expect(checkTransaction({...input,deployment:d,reader:r,intent:{...approval,amount:'11'},fundingIntent:parent})).rejects.toThrow('amount does not match the shortfall');
    await expect(checkTransaction({...input,deployment:d,reader:{...r,async proposalSequence(){return {steps:[{intent:approval,to:address('a'),data:built.data,gas:100n}],collateral:10n};}},intent:approval,fundingIntent:parent})).rejects.toThrow('Collateral sequence changed');
    await expect(checkTransaction({...input,deployment:d,reader:r,intent:approval})).rejects.toThrow();
  });
  it('builds and simulates an intent at a named block', async () => {
    const result = await checkTransaction(input);
    expect(result).toMatchObject({ deployment: 'local-fork', to: address('2'), simulation: { blockNumber: String(LOCAL_FORK_SOURCE.blockNumber + 2n), blockHash: hash('2'), status: 'success' } });
  });
  it('accepts a pinned test-dao deployment and refuses production', async () => {
    const { sourceCheckpoint: _sourceCheckpoint, ...withoutSource } = deployment;
    const testDeployment: Deployment = {...withoutSource, label:'test-dao', chainId:100};
    const syntheticReader = {...reader, async getChainId() { return 100; }, async currentAgreementArbitrator() { return address('6'); }};
    await expect(checkTransaction({...input, deployment:testDeployment, reader:syntheticReader})).resolves.toMatchObject({deployment:'test-dao', contract:'DecisionVoting'});
    await expect(checkTransaction({...input, deployment:testDeployment, reader:{...syntheticReader,async currentAgreementArbitrator(){return address('9');}}})).rejects.toMatchObject({message:'Agreement arbitrator mismatch.'});
    await expect(checkTransaction({...input, deployment:testDeployment, reader:{...syntheticReader,async getProxyKernel(proxy){return proxy === address('a') ? address('9') : address('3');}}})).rejects.toMatchObject({message:'Proxy binding mismatch for Agreement.'});
    await expect(checkTransaction({...input, deployment:testDeployment, reader:{...syntheticReader,async latestBlock(){return {number:0n, hash:hash('2')};}}})).rejects.toMatchObject({message:'Block precedes test-dao source block.'});
    await expect(checkTransaction({...input, deployment:{...testDeployment,label:'production'}, reader:syntheticReader})).rejects.toMatchObject({message:'Signing requires a validated local fork or test DAO.'});
  });
  it('fails on missing or mismatched effects', async () => {
    await expect(checkTransaction({ ...input, reader: { ...reader, async simulate() { return { success: true, gas: 100n }; } } })).rejects.toThrow('Expected effect was not checked');
    await expect(checkTransaction({ ...input, reader: { ...reader, async simulate() { return { success: true, gas: 100n, effects: { before: 0n, after: 2n } }; } } })).rejects.toThrow('Expected effect mismatch');
  });
  it('refuses an unapproved Agreement arbitrator', async () => {
    await expect(checkTransaction({ ...input, intent: { kind: 'agreement.challenge', actionId: '1', offer: '0', finished: false, context: '0x' }, reader: { ...reader, async agreementArbitrator() { return address('b'); } } })).rejects.toThrow('arbitrator mismatch');
  });
  it('refuses settlement under an unapproved arbitrator', async () => {
    await expect(checkTransaction({...input,intent:{kind:'agreement.settle',actionId:'1'},reader:{...reader,async agreementArbitrator(){return address('b');}}})).rejects.toThrow('arbitrator mismatch');
  });
  it('requires the exact simulated collateral increase', async () => {
    const intent = { kind: 'agreement.challenge', actionId: '1', offer: '0', finished: false, context: '0x' };
    const r = { ...reader, async simulate() { return { success: true, gas: 100n, effects: { before: 2n, after: 4n, expected: 3n } }; } };
    await expect(checkTransaction({ ...input, intent, reader: r })).rejects.toThrow('Expected effect mismatch');
  });
  it('requires expected Keeper stake, dispute and period effects', async () => {
    const d = { ...deployment, contracts: { ...deployment.contracts, KeeperCore: { address: address('c'), uupsImplementation: address('5') } } };
    const simulate = (before: bigint, after: bigint, expected?: bigint) => async () => ({ success: true, gas: 100n, effects: { before, after, ...(expected !== undefined ? { expected } : {}) } });
    const stake = { kind: 'keeper.stake', courtId: '1', target: '10' };
    await expect(checkTransaction({ ...input, deployment: d, intent: stake, reader: { ...reader, simulate: simulate(2n, 10n, 10n) } })).resolves.toBeDefined();
    await expect(checkTransaction({ ...input, deployment: d, intent: stake, reader: { ...reader, simulate: simulate(2n, 9n, 10n) } })).rejects.toThrow('Expected effect mismatch');
    await expect(checkTransaction({ ...input, deployment: d, intent: stake, reader: { ...reader, simulate: simulate(4n, 5n, -1n) } })).resolves.toBeDefined();
    await expect(checkTransaction({ ...input, deployment: d, intent: stake, reader: { ...reader, simulate: simulate(4n, 4n, -1n) } })).rejects.toThrow('Expected effect mismatch');
    const period = { kind: 'case.openAppeal', coreId: '1' };
    await expect(checkTransaction({ ...input, deployment: d, intent: period, reader: { ...reader, simulate: simulate(2n, 2n) } })).rejects.toThrow('Expected effect mismatch');
    const dispute = { kind: 'agreement.dispute', actionId: '1', finished: false };
    await expect(checkTransaction({ ...input, intent: dispute, reader: { ...reader, simulate: simulate(0n, 1n) } })).rejects.toThrow('Expected effect mismatch');
    const settle = { kind: 'case.settleRewards', coreId: '1', round: '0', iterations: '2' };
    await expect(checkTransaction({ ...input, deployment: d, intent: settle, reader: { ...reader, async casePeriod() { return 4; }, simulate: simulate(1n, 1n) } })).rejects.toThrow('Expected effect mismatch');
  });
  it('binds retrieval to the Agreement pool and checks the exact decrease', async () => {
    const d = {...deployment,contracts:{...deployment.contracts,AgreementStaking:{address:address('c')}}};
    const intent = {kind:'agreement.retrieve',amount:'4'};
    await expect(checkTransaction({...input,deployment:d,intent})).rejects.toThrow('Agreement staking binding is unavailable');
    const r = {...reader,async checkAgreementStakeBinding(){},async simulate(){return {success:true,gas:100n,effects:{before:10n,after:6n}};}};
    await expect(checkTransaction({...input,deployment:d,intent,reader:r})).resolves.toMatchObject({contract:'AgreementStaking'});
    await expect(checkTransaction({...input,deployment:d,intent,reader:{...r,async simulate(){return {success:true,gas:100n,effects:{before:10n,after:7n}};}}})).rejects.toThrow('Expected effect mismatch');
  });
  it('requires an executed or cancelled governance status', async () => {
    const simulate = (after: bigint) => async () => ({ success: true, gas: 100n, effects: { before: 0n, after } });
    const decision = { kind: 'decision.execute', voteId: '1', executionScript: '0x' };
    const proposal = { kind: 'conviction.cancel', proposalId: '1' };
    await expect(checkTransaction({ ...input, intent: decision, reader: { ...reader, simulate: simulate(3n) } })).resolves.toBeDefined();
    await expect(checkTransaction({ ...input, intent: decision, reader: { ...reader, simulate: simulate(2n) } })).rejects.toThrow('Expected effect mismatch');
    await expect(checkTransaction({ ...input, intent: proposal, reader: { ...reader, simulate: simulate(2n) } })).resolves.toBeDefined();
    await expect(checkTransaction({ ...input, intent: proposal, reader: { ...reader, simulate: simulate(1n) } })).rejects.toThrow('Expected effect mismatch');
  });
  it('checks the identity application transition', async () => {
    const d = { ...deployment, contracts: { ...deployment.contracts, IdentityRegistry: { address: address('c') } } };
    const intent = { kind: 'identity.finalize', id: '1' };
    const simulate = (after: bigint) => async () => ({ success: true, gas: 100n, effects: { before: 1n, after } });
    await expect(checkTransaction({ ...input, deployment: d, intent, reader: { ...reader, simulate: simulate(3n) } })).resolves.toBeDefined();
    await expect(checkTransaction({ ...input, deployment: d, intent, reader: { ...reader, simulate: simulate(2n) } })).rejects.toThrow('Expected effect mismatch');
    const member = { kind: 'identity.defendMember', id: '1', evidenceHash: hash('1') };
    await expect(checkTransaction({ ...input, deployment: d, intent: member, reader: { ...reader, simulate: simulate(2n) } })).resolves.toBeDefined();
    await expect(checkTransaction({ ...input, deployment: d, intent: member, reader: { ...reader, simulate: simulate(3n) } })).rejects.toThrow('Expected effect mismatch');
  });
  it('checks the full balance for a human stake-all action', async () => {
    const intent = { kind: 'conviction.stakeAll', proposalId: '1' };
    const simulate = (after: bigint) => async () => ({ success: true, gas: 100n, effects: { before: 2n, after, expected: 5n } });
    await expect(checkTransaction({ ...input, intent, reader: { ...reader, simulate: simulate(7n) } })).resolves.toMatchObject({ expectedStake: '5' });
    await expect(checkTransaction({ ...input, intent, reader: { ...reader, simulate: simulate(6n) } })).rejects.toThrow('Expected effect mismatch');
  });
  it('rejects a block that changed during simulation', async () => {
    const r = { ...reader, async getBlockHash(block: bigint) { return block === LOCAL_FORK_SOURCE.blockNumber ? LOCAL_FORK_SOURCE.blockHash : hash(block === LOCAL_FORK_SOURCE.blockNumber + 1n ? '1' : '3'); } };
    await expect(checkTransaction({ ...input, reader: r })).rejects.toThrow('Simulation block changed');
  });
  it('requires an exact approval bound to the funded action', async () => {
    const intent = { kind: 'token.approve', funding: 'conviction.stake', amount: '10' };
    const fundingIntent = { kind: 'conviction.stake', proposalId: '1', amount: '10' };
    const r = { ...reader, async simulate() { return { success: true, gas: 100n, effects: { before: 0n, after: 10n } }; } };
    await expect(checkTransaction({ ...input, intent, reader: r })).rejects.toThrow('Unknown or invalid intent');
    await expect(checkTransaction({ ...input, intent, fundingIntent, reader: r })).resolves.toMatchObject({ contract: 'Honey' });
    await expect(checkTransaction({ ...input, intent: { ...intent, amount: '11' }, fundingIntent, reader: r })).rejects.toThrow('Approval amount');
    await expect(checkTransaction({ ...input, intent, fundingIntent: { kind: 'keeper.stake', courtId: '1', target: '10' }, reader: r })).rejects.toThrow('funding action does not match');
  });
  it('refuses unlisted swap tokens with the expected path and an example', async () => {
    const d = { ...deployment, tokens: { FIRST: address('c'), SECOND: address('d') }, contracts: { ...deployment.contracts, SwapRouter: { address: address('e') } } };
    const intent = { kind: 'swap.exactInput', amount: '1', limit: '1', path: [address('c'), address('f')], recipient: address('8'), deadline: '123' };
    await expect(checkTransaction({ ...input, deployment: d, intent })).rejects.toThrow(`Unlisted swap token ${address('f')}. Expected a path of at least two deployment-listed token addresses, for example`);
  });
  it('requires exact approval tied to the swap input token', async () => {
    const d = { ...deployment, tokens: { FIRST: address('c'), SECOND: address('d') }, contracts: { ...deployment.contracts, SwapRouter: { address: address('e') } } };
    const fundingIntent = { kind: 'swap.exactInput', amount: '10', limit: '1', path: [address('c'), address('d')], recipient: address('8'), deadline: '123' };
    const intent = { kind: 'token.swapApproval', token: address('c'), amount: '10' };
    const r = { ...reader, async simulate() { return { success: true, gas: 100n, effects: { before: 0n, after: 10n } }; } };
    await expect(checkTransaction({ ...input, deployment: d, intent, fundingIntent, reader: r })).resolves.toMatchObject({ contract: 'SwapToken' });
    await expect(checkTransaction({ ...input, deployment: d, intent: { ...intent, amount: '11' }, fundingIntent, reader: r })).rejects.toThrow('Approval amount');
    await expect(checkTransaction({ ...input, deployment: d, intent: { ...intent, token: address('d') }, fundingIntent, reader: r })).rejects.toThrow('matching funded action');
  });
  it('binds legacy Keeper approvals to the action, token and exact deposit', async () => {
    const d = { ...deployment, tokens: { HNY: address('c') }, contracts: { ...deployment.contracts, LegacyKeeperRegistry: { address: address('d') }, LegacyDisputeManager: { address: address('e') } } };
    const fundingIntent = { kind: 'legacyKeeper.stake', keeper: address('8'), amount: '10', data: '0x' };
    const intent = { kind: 'token.legacyApproval', token: address('c'), amount: '10' };
    const r = { ...reader, async requiredApproval() { return { required: 10n, allowance: 0n, token: address('c') }; }, async simulate() { return { success: true, gas: 100n, effects: { before: 0n, after: 10n } }; } };
    await expect(checkTransaction({ ...input, deployment: d, intent, fundingIntent, reader: r })).resolves.toMatchObject({ contract: 'SwapToken' });
    await expect(checkTransaction({ ...input, deployment: d, intent: { ...intent, amount: '11' }, fundingIntent, reader: r })).rejects.toThrow('Approval amount');
    await expect(checkTransaction({ ...input, deployment: d, intent, fundingIntent: { ...fundingIntent, data: '0x12' }, reader: r })).rejects.toThrow('data field only supports 0x');
    await expect(checkTransaction({ ...input, deployment: d, intent, fundingIntent, reader: { ...r, async requiredApproval() { return { required: 10n, allowance: 0n, token: address('b') }; } } })).rejects.toThrow('token does not match');
  });
  it('requires the pinned Disputes manager and exact appeal deposit', async () => {
    const d = { ...deployment, tokens: { HNY: address('c') }, contracts: { ...deployment.contracts, LegacyDisputeManager: { address: address('e') } } };
    const fundingIntent = { kind: 'legacyKeeper.appeal', disputeId: '1', roundId: '0', ruling: '1' };
    const intent = { kind: 'token.legacyApproval', token: address('c'), amount: '10' };
    const r = { ...reader, async getLegacyModule() { return address('e'); }, async requiredApproval() { return { required: 10n, allowance: 0n, token: address('c') }; }, async simulate() { return { success: true, gas: 100n, effects: { before: 0n, after: 10n } }; } };
    await expect(checkTransaction({ ...input, deployment: d, intent, fundingIntent, reader: r })).resolves.toMatchObject({ fundingIntent });
    await expect(checkTransaction({ ...input, deployment: d, intent, fundingIntent, reader: { ...r, async getLegacyModule() { return address('d'); } } })).rejects.toThrow('Legacy module binding mismatch');
    await expect(checkTransaction({ ...input, deployment: d, intent, fundingIntent, reader: { ...r, async requiredApproval() { return { required: 11n, allowance: 0n, token: address('c') }; } } })).rejects.toThrow('Approval amount');
  });
  it('requires the simulated swap output to meet its limit', async () => {
    const d = { ...deployment, tokens: { FIRST: address('c'), SECOND: address('d') }, contracts: { ...deployment.contracts, SwapRouter: { address: address('e') } } };
    const intent = { kind: 'swap.exactInput', amount: '10', limit: '5', path: [address('c'), address('d')], recipient: address('8'), deadline: '123' };
    const simulate = (after: bigint) => async () => ({ success: true, gas: 100n, effects: { before: 2n, after } });
    await expect(checkTransaction({ ...input, deployment: d, intent, reader: { ...reader, simulate: simulate(7n) } })).resolves.toMatchObject({ contract: 'SwapRouter' });
    await expect(checkTransaction({ ...input, deployment: d, intent, reader: { ...reader, simulate: simulate(6n) } })).rejects.toThrow('Expected effect mismatch');
  });
  it('refuses a stale case phase and an unbound Keeper ballot', async () => {
    const d = { ...deployment, contracts: { ...deployment.contracts, KeeperCore: { address: address('c'), uupsImplementation: address('5') }, DisputeKit: { address: address('d'), uupsImplementation: address('5') } } };
    const stale = { ...reader, async casePeriod() { return 3; } };
    await expect(checkTransaction({ ...input, deployment: d, intent: { kind: 'case.openAppeal', coreId: '1' }, reader: stale })).rejects.toThrow('case period changed');
    const unbound = { ...reader, async checkBallotBinding() { throw new Error('Keeper ballot contract mismatch.'); } };
    await expect(checkTransaction({ ...input, deployment: d, intent: { kind: 'keeper.ballot', disputeId: '1', roundId: '0', voteIds: ['0'], choice: '1', salt: '0', justification: '' }, reader: unbound })).rejects.toThrow('ballot contract mismatch');
    await expect(checkTransaction({ ...input, deployment: d, intent: { kind: 'keeper.ballot', disputeId: '1', roundId: '0', voteIds: ['0'], choice: '1', salt: '0', justification: '' }, reader: { ...reader, async simulate() { return { success: true, gas: 100n }; } } })).rejects.toThrow('Expected effect was not checked');
  });
  it('refuses changed legacy voting modules', async () => {
    const d = { ...deployment, contracts: { ...deployment.contracts, LegacyVoting: { address: address('c') } } };
    const intent = { kind: 'legacyKeeper.commit', voteId: '1', commitment: hash('1') };
    expect(webIntentNeedsLegacy(intent)).toBe(true);
    expect(webIntentNeedsLegacy({kind:'token.legacyApproval'},{kind:'legacyKeeper.appeal'})).toBe(true);
    expect(webIntentNeedsLegacy({kind:'keeper.stake'})).toBe(false);
    await expect(checkTransaction({ ...input, deployment: d, intent })).rejects.toThrow('Legacy module binding mismatch');
    await expect(checkTransaction({ ...input, deployment: d, intent, reader: { ...reader, async getLegacyModule() { return address('d'); } } })).rejects.toThrow('Legacy module binding mismatch');
    await expect(checkTransaction({ ...input, deployment: d, intent, reader: { ...reader, async getLegacyModule() { return address('c'); } } })).resolves.toMatchObject({ contract: 'LegacyVoting' });
  });
  it('fails when simulation, gas or implementation does not pass', async () => {
    await expect(checkTransaction({ ...input, gasCap: 10n })).rejects.toThrow('gas cap');
    await expect(checkTransaction({ ...input, reader: { ...reader, async getApp() { return address('9'); } } })).rejects.toThrow('implementation mismatch');
  });
});
