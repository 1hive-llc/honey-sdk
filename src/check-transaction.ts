import { isAddress, keccak256, zeroAddress, type Address, type Hex } from 'viem';
import { caseDrawStep, courtDrawStep, courtReopenStep, type CaseDrawState, type CourtDrawState } from './web/jury-draw.js';
import { buildIntent, type Intent } from './intents.js';
import { verifyDeployment, type Deployment, type DeploymentReader } from './deployments.js';
import { reviewedPublicCourtPin } from './web/public-court-pin.js';

export type PrivateForkBinding = {
  mode: 'private';
  label: 'test-dao-fork';
  chainId: 31337;
  account: Address;
  sourceCheckpoint: { blockNumber: bigint | number | string; blockHash: string };
  forkCheckpoint: { blockNumber: bigint | number | string; blockHash: string };
  /** Trusted runtime pin of the Keeper randomness source (BlockhashRNG runtime code hash). Without it no draw step is offered. */
  drawRng?: { address: Address; codeHash: Hex };
};

export type Simulation = { success: boolean; gas: bigint; effects?: { before: bigint; after: bigint; expected?: bigint } };
export type CheckReader = DeploymentReader & {
  latestBlock(): Promise<{ number: bigint; hash: Hex }>;
  getCode(address: Address, block: bigint): Promise<Hex | undefined>;
  simulate(tx: { from: Address; to: Address; data: Hex; value: bigint }, block: bigint, intent: Intent, funding?: { to: Address; data: Hex; required: bigint }): Promise<Simulation>;
  agreementArbitrator(actionId: bigint, block: bigint): Promise<Address>;
  currentAgreementArbitrator?(block: bigint): Promise<Address>;
  agreementDispute(actionId: bigint, block: bigint): Promise<bigint>;
  keeperSortition(block: bigint): Promise<Address>;
  checkKeeperIncrease?(sender: Address, group: bigint, target: bigint, block: bigint): Promise<void>;
  checkKeeperQueue?(module: Address, iterations: bigint, block: bigint): Promise<void>;
  checkIdentityBindings(block: bigint): Promise<void>;
  /** Pinned IDENTITY_BOND manager, the sender's current permission for it and the application bond. Throws unless the context manager is the verified IdentityRegistry. */
  identityManagerAllowance?(sender: Address, block: bigint): Promise<{ manager: Address; allowance: bigint; bond: bigint }>;
  checkAgreementStakeBinding?(block: bigint): Promise<void>;
  casePeriod(coreId: bigint, block: bigint): Promise<number>;
  checkBallotBinding(coreId: bigint, roundId: bigint, block: bigint): Promise<void>;
  /** Same link checks as queryCaseActions: Agreement action -> disputed challenge -> pinned adapter -> exactly this core dispute (round 0). Throws otherwise. */
  checkHoneyCase?(actionId: bigint, coreId: bigint, block: bigint): Promise<void>;
  /** SortitionModule.rng() of the pinned module at a block. */
  sortitionRng?(sortition: Address, block: bigint): Promise<Address>;
  /** BlockhashRNG.consumer() at a block. */
  rngConsumer?(rng: Address, block: bigint): Promise<Address>;
  /** Global draw state, and the case state when coreId is given, all at one block. */
  juryDrawState?(input: { sortition: Address; rng: Address; core: Address; coreId?: bigint }, block: bigint): Promise<{ court: CourtDrawState; case?: CaseDrawState }>;
  requiredApproval(intent: Intent, sender: Address, spender: Address, block: bigint): Promise<{ required: bigint; allowance: bigint; token?: Address }>;
  proposalSequence?(intent: Intent, sender: Address, block: bigint): Promise<{ steps: Array<{ intent: Intent; to: Address; data: Hex; gas: bigint }>; collateral: bigint; reused?: boolean }>;
};
export type CheckedTransaction = { calls?: {intent:Intent;to:Address;data:Hex}[]; deployment: Deployment['label']; from: Address; to: Address; data: Hex; value: '0'; intent: Intent; fundingIntent?: Intent; keeperSortition?: Address; collateralAtRisk?: string; collateralToken?: Address; expectedStake?: string; contract: string; method: string; simulation: { blockNumber: string; blockHash: Hex; gas: string; status: 'success' } };
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
type Pin = { blockNumber: bigint | number | string; blockHash: string };
const samePin = (a: Pin | undefined, b: Pin | undefined) => Boolean(a && b && typeof a.blockHash === 'string' && /^0x[0-9a-fA-F]{64}$/.test(a.blockHash) && BigInt(a.blockNumber) === BigInt(b.blockNumber) && same(a.blockHash, b.blockHash));
/** Private governance mode (off by default): only a server-supplied binding naming this exact test-dao-fork 31337
 * source and fork pins and this exact sender. Anything missing or different is refused like any other deployment. */
function verifiedPrivateFork(input: { from: Address; deployment: Deployment; privateFork?: PrivateForkBinding }) {
  const p = input.privateFork, d = input.deployment;
  if (!p || typeof p !== 'object' || p.mode !== 'private' || p.label !== 'test-dao-fork' || p.chainId !== 31337) return false;
  if (d.label !== 'test-dao-fork' || d.chainId !== 31337 || !samePin(p.sourceCheckpoint, d.sourceCheckpoint) || !samePin(p.forkCheckpoint, d.checkpoint)) return false;
  return typeof p.account === 'string' && isAddress(p.account) && isAddress(input.from) && same(p.account, input.from);
}

/** Build and check a transaction. Throws whenever required evidence is unavailable or mismatched. */
export async function checkTransaction(input: { intent: unknown; fundingIntent?: unknown; from: Address; deployment: Deployment; gasCap: bigint; reader: CheckReader; privateFork?: PrivateForkBinding; /** Server-side opt-in for verified public test-dao court progression checks. Never set from request input. */ publicCourt?: 'web' }): Promise<CheckedTransaction> {
  const { reader, deployment } = input;
  const privateFork = verifiedPrivateFork(input);
  if (!((deployment.label === 'local-fork' && deployment.chainId === 31337) || (deployment.label === 'test-dao' && deployment.chainId === 100) || privateFork)) throw new Error('Signing requires a validated local fork or test DAO.');
  if (!isAddress(input.from) || same(input.from, zeroAddress)) throw new Error('A valid sender is required.');
  if (typeof input.gasCap !== 'bigint' || input.gasCap <= 0n) throw new Error('A positive gas cap is required.');
  const collateral = deployment.collateralSpender;
  if (!collateral) throw new Error('Pinned collateral contract is missing.');
  const fundingKind = input.fundingIntent && typeof input.fundingIntent === 'object' && 'kind' in input.fundingIntent ? input.fundingIntent.kind : undefined;
  const legacySpender = fundingKind === 'legacyKeeper.stake' ? deployment.contracts.LegacyKeeperRegistry?.address : fundingKind === 'legacyKeeper.appeal' || fundingKind === 'legacyKeeper.confirmAppeal' ? deployment.contracts.LegacyDisputeManager?.address : undefined;
  const built = buildIntent(input.intent, { collateral, agreementStake: deployment.contracts.AgreementStaking?.address, conviction: deployment.contracts.ConvictionVoting?.address, keeper: deployment.contracts.KeeperCore?.address, identityStake: deployment.contracts.IdentityStakeRegistry?.address, identityManager: deployment.contracts.IdentityRegistry?.address, identityArbitrator: deployment.contracts.IdentityArbitrator?.address, swapRouter: deployment.contracts.SwapRouter?.address, legacySpender });
  if (built.intent.kind === 'swap.exactInput' || built.intent.kind === 'swap.exactOutput') {
    const unlisted = built.intent.path.find(token => !Object.values(deployment.tokens ?? {}).some(address => same(address, token)));
    if (unlisted) throw new Error(`Unlisted swap token ${unlisted}. Expected a path of at least two deployment-listed token addresses, for example ["0xe91D153E0b41518A2Ce8Dd3D7944Fa863463a97d","0x71850b7E9Ee3f13Ab46d67167341E4bDc905Eef9"].`);
  }
  const approvalToken = built.intent.kind === 'token.swapApproval' || built.intent.kind === 'token.legacyApproval' ? built.intent.token : undefined;
  if (approvalToken && !Object.values(deployment.tokens ?? {}).some(address => same(address, approvalToken))) throw new Error(`Unlisted token ${approvalToken}. Expected a deployment-listed token, for example 0x71850b7E9Ee3f13Ab46d67167341E4bDc905Eef9.`);
  const moduleCall = built.contract === 'KeeperSortition';
  const listed = moduleCall ? undefined : approvalToken && Object.values(deployment.tokens ?? {}).some(address => same(address, approvalToken)) ? { address: approvalToken } : deployment.contracts[built.contract];
  if (!listed && !moduleCall) throw new Error(`Deployment has no ${built.contract} address.`);
  const block = await reader.latestBlock();
  if (typeof block.number !== 'bigint' || block.number < 0n || !/^0x[0-9a-fA-F]{64}$/.test(block.hash)) throw new Error('Simulation block is unavailable.');
  let keeperSortition: Address | undefined;
  if (moduleCall) {
    // The Keeper module is the one the verified Keeper core named at the deployment checkpoint and still names now.
    const core = deployment.contracts.KeeperCore?.address;
    if (!core || !deployment.checkpoint) throw new Error('Keeper deployment checkpoint is missing.');
    if (await verifyDeployment(deployment, core, block.number, reader) !== 'KeeperCore') throw new Error('Keeper core is not verified.');
    const [pinned, current] = await Promise.all([reader.keeperSortition(deployment.checkpoint.blockNumber), reader.keeperSortition(block.number)]);
    if (!same(pinned, current)) throw new Error('Keeper module mismatch.');
    keeperSortition = pinned;
  }
  const target = keeperSortition ? { address: keeperSortition } : listed!;
  if (built.intent.kind === 'keeper.collect' && !same(built.intent.account, input.from)) throw new Error('A held amount can only be collected to its own wallet.');
  if (deployment.label === 'test-dao' || privateFork) {
    const agreement = deployment.contracts.Agreement?.address;
    if (!agreement || await verifyDeployment(deployment, agreement, block.number, reader) !== 'Agreement') throw new Error('Agreement deployment binding is unavailable.');
    if (!reader.currentAgreementArbitrator) throw new Error('Agreement arbitrator is unavailable.');
    const current = await reader.currentAgreementArbitrator(block.number);
    if (!deployment.agreementArbitrators.some(a => same(a, current))) throw new Error('Agreement arbitrator mismatch.');
  }
  if (built.intent.kind === 'agreement.retrieve') { if (!reader.checkAgreementStakeBinding || !deployment.contracts.Agreement || await verifyDeployment(deployment, deployment.contracts.Agreement.address, block.number, reader) !== 'Agreement') throw new Error('Agreement staking binding is unavailable.'); await reader.checkAgreementStakeBinding(block.number); }
  if (built.intent.kind.startsWith('identity.') || (built.intent.kind === 'token.approve' && (built.intent.funding === 'identity.deposit' || built.intent.funding === 'identity.depositAndApply'))) await reader.checkIdentityBindings(block.number);
  if (built.intent.kind === 'identity.approveManager') {
    if (!reader.identityManagerAllowance || !deployment.contracts.IdentityRegistry) throw new Error('Identity bond manager is unavailable.');
    // The ledger is the call target, but the registry receives the permission.
    if (await verifyDeployment(deployment, deployment.contracts.IdentityRegistry.address, block.number, reader) !== 'IdentityRegistry') throw new Error('Identity bond manager mismatch.');
    const binding = await reader.identityManagerAllowance(input.from, block.number);
    if (!same(binding.manager, deployment.contracts.IdentityRegistry.address)) throw new Error('Identity bond manager mismatch.');
    if (binding.bond <= 0n || binding.allowance >= binding.bond) throw new Error('Identity bond permission is already sufficient.');
    if (BigInt(built.intent.amount) !== binding.bond) throw new Error('Identity bond permission must equal the application bond.');
  }
  if (built.intent.kind === 'identity.approveAndApply') {
    if (!reader.identityManagerAllowance || !deployment.contracts.IdentityRegistry) throw new Error('Identity bond manager is unavailable.');
    // Honey is the call target, while IdentityRegistry receives the approveAndCall callback.
    if (await verifyDeployment(deployment, deployment.contracts.IdentityRegistry.address, block.number, reader) !== 'IdentityRegistry') throw new Error('Identity bond manager mismatch.');
    const binding = await reader.identityManagerAllowance(input.from, block.number);
    if (!same(binding.manager, deployment.contracts.IdentityRegistry.address)) throw new Error('Identity bond manager mismatch.');
    if (binding.bond <= 0n || BigInt(built.intent.amount) !== binding.bond) throw new Error('Identity application bond amount mismatch.');
  }
  const code = await reader.getCode(target.address, block.number);
  if (!code || code === '0x') throw new Error('Target bytecode is unavailable.');
  const verifiedContract = moduleCall ? 'KeeperSortition' : await verifyDeployment(deployment, target.address, block.number, reader);
  if (verifiedContract !== built.contract && !(approvalToken && same(approvalToken, target.address))) throw new Error('Intent target does not match deployment.');
  const contract = approvalToken ? 'SwapToken' : verifiedContract;
  const sequenceStep = built.intent.kind === 'agreement.approveAndStake' || built.intent.kind === 'agreement.stakeCollateral' || built.intent.kind === 'agreement.allowCollateralManager' || built.intent.kind === 'agreement.increaseCollateralAllowance' || (built.intent.kind === 'token.approve' && built.intent.funding === 'agreement.staking') || (built.intent.kind === 'agreement.sign' && input.fundingIntent !== undefined);
  const parent = sequenceStep ? buildIntent(input.fundingIntent, {}).intent : built.intent;
  if (sequenceStep || ['conviction.addProposal','conviction.addSignalingProposal','decision.newVote'].includes(parent.kind)) {
    if (!['conviction.addProposal','conviction.addSignalingProposal','decision.newVote'].includes(parent.kind) || !reader.proposalSequence) throw new Error('Agreement collateral sequence requires its funded action.');
    const sequence = await reader.proposalSequence(parent,input.from,block.number);
    const first = sequence.steps[0];
    if (!first || first.intent.kind !== built.intent.kind || !same(first.to,target.address) || !same(first.data,built.data)) throw new Error('Collateral sequence changed or the amount does not match the shortfall.');
    const targets = new Set(sequence.steps.map(step => step.to));
    if (sequence.steps.some(step => step.gas <= 0n || step.gas > input.gasCap)) throw new Error('Collateral sequence target or simulation is invalid.');
    await Promise.all([...targets].map(async address => {
      const pin = Object.entries(deployment.contracts).find(([,value]) => same(value.address,address));
      const [verified,code] = await Promise.all([verifyDeployment(deployment,address,block.number,reader),reader.getCode(address,block.number)]);
      if (!pin || verified !== pin[0] || !code || code === '0x') throw new Error('Collateral sequence target or simulation is invalid.');
    }));
    const finalHash = await reader.getBlockHash(block.number);
    if (!finalHash || !same(finalHash,block.hash)) throw new Error('Simulation block changed.');
    return {calls:sequence.steps.map(({intent,to,data}) => ({intent,to,data})),deployment:deployment.label,from:input.from,to:target.address,data:built.data,value:'0',intent:built.intent,...(sequenceStep ? {fundingIntent:parent} : {}),contract,method:built.method,collateralAtRisk:String(sequence.collateral),simulation:{blockNumber:String(block.number),blockHash:block.hash,gas:String(first.gas),status:'success'}};
  }
  let legacyCollateral: { required: bigint; token?: Address } | undefined;
  if (built.intent.kind === 'legacyKeeper.stake') {
    const binding = await reader.requiredApproval(built.intent, input.from, target.address, block.number);
    if (!binding.token || !deployment.tokens?.HNY || !same(binding.token, deployment.tokens.HNY)) throw new Error('Keeper stake token binding mismatch.');
  }
  if (built.intent.kind === 'legacyKeeper.appeal' || built.intent.kind === 'legacyKeeper.confirmAppeal') {
    legacyCollateral = await reader.requiredApproval(built.intent, input.from, target.address, block.number);
    if (!legacyCollateral.token || !Object.values(deployment.tokens ?? {}).some(token => same(token, legacyCollateral!.token!))) throw new Error('Appeal fee token is not listed in the deployment.');
  }
  let fundingIntent: Intent | undefined;
  let fundingSimulation: { to: Address; data: Hex; required: bigint } | undefined;
  if (built.intent.kind === 'token.legacyApproval') {
    const funded = buildIntent(input.fundingIntent, {});
    if (!['legacyKeeper.stake', 'legacyKeeper.appeal', 'legacyKeeper.confirmAppeal'].includes(funded.intent.kind) || !legacySpender || !deployment.contracts[funded.contract] || !same(deployment.contracts[funded.contract]!.address, legacySpender) || await verifyDeployment(deployment, legacySpender, block.number, reader) !== funded.contract) throw new Error('Keeper approval requires its pinned funding action.');
    const code = await reader.getCode(legacySpender, block.number);
    if (!code || code === '0x') throw new Error('Keeper funding target has no code.');
    const binding = await reader.requiredApproval(funded.intent, input.from, legacySpender, block.number);
    if (!binding.token || !same(binding.token, built.intent.token)) throw new Error('Keeper approval token does not match the funding action.');
    const amount = BigInt(built.intent.amount);
    if (binding.required <= 0n || binding.allowance >= binding.required || !(amount === binding.required || (amount === 0n && binding.allowance > 0n))) throw new Error('Approval amount does not match the funding action.');
    fundingIntent = funded.intent;
    fundingSimulation = { to: legacySpender, data: funded.data, required: binding.required };
  }
  if (built.intent.kind === 'token.swapApproval') {
    const funded = buildIntent(input.fundingIntent, { swapRouter: deployment.contracts.SwapRouter?.address });
    const action = funded.intent;
    if ((action.kind !== 'swap.exactInput' && action.kind !== 'swap.exactOutput') || !same(action.path[0]!, built.intent.token)) throw new Error('Swap approval requires its matching funded action.');
    const unlisted = action.path.find(token => !Object.values(deployment.tokens ?? {}).some(address => same(address, token)));
    if (unlisted) throw new Error(`Unlisted swap token ${unlisted}. Expected a path of at least two deployment-listed token addresses, for example ["0xe91D153E0b41518A2Ce8Dd3D7944Fa863463a97d","0x71850b7E9Ee3f13Ab46d67167341E4bDc905Eef9"].`);
    const router = deployment.contracts.SwapRouter?.address;
    if (!router || await verifyDeployment(deployment, router, block.number, reader) !== 'SwapRouter') throw new Error('Swap router is not verified.');
    const routerCode = await reader.getCode(router, block.number);
    if (!routerCode || routerCode === '0x') throw new Error('Swap router is not verified.');
    const binding = await reader.requiredApproval(action, input.from, router, block.number);
    const amount = BigInt(built.intent.amount);
    if (binding.required <= 0n || binding.allowance >= binding.required || !(amount === binding.required || (amount === 0n && binding.allowance > 0n))) throw new Error('Approval amount does not match the funding action.');
    fundingIntent = action;
    fundingSimulation = { to: router, data: funded.data, required: binding.required };
  }
  if (built.intent.kind === 'token.approve') {
    const funded = buildIntent(input.fundingIntent, { collateral, conviction: deployment.contracts.ConvictionVoting?.address, keeper: deployment.contracts.KeeperCore?.address, identityStake: deployment.contracts.IdentityStakeRegistry?.address, identityManager: deployment.contracts.IdentityRegistry?.address, identityArbitrator: deployment.contracts.IdentityArbitrator?.address });
    const funding = funded.intent;
    const kindMatches = built.intent.funding === 'conviction.stake' ? funding.kind === 'conviction.stake' || funding.kind === 'conviction.stakeAll' : built.intent.funding === 'keeper.stake' ? funding.kind === 'keeper.stake' : built.intent.funding === 'identity.deposit' ? funding.kind === 'identity.deposit' : built.intent.funding === 'identity.depositAndApply' ? funding.kind === 'identity.depositAndApply' : ['agreement.challenge', 'agreement.dispute', 'decision.newVote', 'conviction.addProposal', 'conviction.addSignalingProposal'].includes(funding.kind);
    if (!kindMatches) throw new Error('Approval funding action does not match.');
    fundingIntent = funding;
    const spender = built.intent.funding === 'conviction.stake' ? deployment.contracts.ConvictionVoting?.address : built.intent.funding === 'keeper.stake' ? deployment.contracts.KeeperCore?.address : built.intent.funding === 'identity.deposit' ? deployment.contracts.IdentityStakeRegistry?.address : built.intent.funding === 'identity.depositAndApply' ? deployment.contracts.IdentityRegistry?.address : collateral;
    if (!spender) throw new Error('Approval spender is not pinned.');
    const fundingTarget = deployment.contracts[funded.contract];
    if (!fundingTarget) throw new Error('Funding action target is not verified.');
    const fundingCode = await reader.getCode(fundingTarget.address, block.number);
    if (!fundingCode || fundingCode === '0x' || await verifyDeployment(deployment, fundingTarget.address, block.number, reader) !== funded.contract) throw new Error('Funding action target is not verified.');
    const binding = await reader.requiredApproval(funding, input.from, spender, block.number);
    fundingSimulation = { to: fundingTarget.address, data: funded.data, required: binding.required };
    const amount = BigInt(built.intent.amount);
    if (binding.required <= 0n || binding.allowance >= binding.required || !(amount === binding.required || (amount === 0n && binding.allowance > 0n))) throw new Error('Approval amount does not match the funding action.');
  }
  if (built.intent.kind === 'agreement.challenge' || built.intent.kind === 'agreement.settle' || built.intent.kind === 'agreement.dispute' || built.intent.kind === 'agreement.evidence' || built.intent.kind === 'agreement.resolve') {
    const arbitrator = await reader.agreementArbitrator(BigInt(built.intent.actionId), block.number);
    if (!deployment.agreementArbitrators.some(a => same(a, arbitrator))) throw new Error('Agreement arbitrator mismatch.');
    if ((built.intent.kind === 'agreement.evidence' || built.intent.kind === 'agreement.resolve') && await reader.agreementDispute(BigInt(built.intent.actionId), block.number) !== BigInt(built.intent.disputeId)) throw new Error('Agreement dispute does not match the action.');
  }
  if (built.intent.kind === 'case.openAppeal' || built.intent.kind === 'case.closeAppeal' || built.intent.kind === 'case.settleRewards' || built.intent.kind === 'case.deliverRuling') {
    const expected = built.intent.kind === 'case.openAppeal' ? 2 : built.intent.kind === 'case.closeAppeal' ? 3 : 4;
    if (await reader.casePeriod(BigInt(built.intent.coreId), block.number) !== expected) throw new Error('Disputes case period changed.');
  }
  if (built.intent.kind === 'keeper.ballot') {
    if (await reader.casePeriod(BigInt(built.intent.disputeId), block.number) !== 2) throw new Error('Keeper voting period changed.');
    await reader.checkBallotBinding(BigInt(built.intent.disputeId), BigInt(built.intent.roundId), block.number);
  }
  if (built.intent.kind === 'keeper.stake') {
    if (!deployment.checkpoint) throw new Error('Keeper deployment checkpoint is missing.');
    const [pinned, current] = await Promise.all([reader.keeperSortition(deployment.checkpoint.blockNumber), reader.keeperSortition(block.number)]);
    if (!same(pinned, current)) throw new Error('Keeper module mismatch.');
    keeperSortition = pinned;
  }
  const stake = built.intent.kind === 'keeper.stake' ? built.intent : fundingIntent?.kind === 'keeper.stake' ? fundingIntent : undefined;
  if (stake) {
    if (!reader.checkKeeperIncrease) throw new Error('Keeper ruling mode could not be checked.');
    await reader.checkKeeperIncrease(input.from, BigInt(stake.courtId), BigInt(stake.target), block.number);
  }
  if (built.intent.kind === 'keeper.applyQueued') {
    if (!reader.checkKeeperQueue || !keeperSortition) throw new Error('Waiting Keeper changes could not be checked.');
    await reader.checkKeeperQueue(keeperSortition, BigInt(built.intent.iterations), block.number);
  }
  if (built.intent.kind === 'court.passPhase' || built.intent.kind === 'case.draw' || built.intent.kind === 'case.startVoting') {
    // Private mode, or server-side web opt-in matching the reviewed public test-dao court pin.
    const publicPin = !privateFork && input.publicCourt === 'web' ? reviewedPublicCourtPin(deployment) : undefined;
    if (!privateFork && !publicPin) throw new Error('Jury draw steps are only available on a verified court binding.');
    const pin = privateFork ? input.privateFork?.drawRng : { address: publicPin!.rng, codeHash: publicPin!.rngCodeHash };
    const core = deployment.contracts.KeeperCore?.address;
    if (!pin || typeof pin.address !== 'string' || !isAddress(pin.address) || same(pin.address, zeroAddress) || typeof pin.codeHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(pin.codeHash) || !reader.sortitionRng || !reader.rngConsumer || !reader.juryDrawState) throw new Error('Jury draw randomness is not a supported pinned source.');
    if (!core || !deployment.checkpoint) throw new Error('Keeper deployment checkpoint is missing.');
    if (await verifyDeployment(deployment, core, block.number, reader) !== 'KeeperCore') throw new Error('Keeper core is not verified.');
    const [pinned, current] = await Promise.all([reader.keeperSortition(deployment.checkpoint.blockNumber), reader.keeperSortition(block.number)]);
    if (!same(pinned, current) || (publicPin && !same(pinned, publicPin.sortitionModule))) throw new Error('Keeper module mismatch.');
    const [rngAtPin, rngNow] = await Promise.all([reader.sortitionRng(pinned, deployment.checkpoint.blockNumber), reader.sortitionRng(pinned, block.number)]);
    if (!same(rngAtPin, pin.address) || !same(rngNow, pin.address)) throw new Error('Jury draw randomness source changed.');
    // Public: verify RNG runtime code and consumer link at BOTH the reviewed source checkpoint and the current block.
    for (const codeBlock of publicPin ? [...new Set([deployment.checkpoint.blockNumber, block.number])] : [block.number]) {
      const rngCode = await reader.getCode(pin.address, codeBlock);
      if (!rngCode || rngCode === '0x' || !same(keccak256(rngCode), pin.codeHash)) throw new Error('Jury draw randomness code does not match the pinned source.');
      if (!same(await reader.rngConsumer(pin.address, codeBlock), pinned)) throw new Error('Jury draw randomness consumer mismatch.');
    }
    const coreId = built.intent.kind === 'court.passPhase' ? undefined : BigInt(built.intent.coreId);
    if (built.intent.kind !== 'court.passPhase') {
      if (!reader.checkHoneyCase) throw new Error('Keeper case binding is unavailable.');
      await reader.checkHoneyCase(BigInt(built.intent.actionId), BigInt(built.intent.coreId), block.number);
    }
    const state = await reader.juryDrawState({ sortition: pinned, rng: pin.address, core, ...(coreId !== undefined ? { coreId } : {}) }, block.number);
    if (coreId !== undefined && !state.case) throw new Error('Jury draw case state is unavailable.');
    const step = coreId === undefined ? courtDrawStep(state.court) : caseDrawStep(state.court, state.case!);
    const due = built.intent.kind === 'court.passPhase' ? step.step === 'pass-phase' && String(step.from) === built.intent.phase : built.intent.kind === 'case.draw' ? step.step === 'draw' : step.step === 'start-voting';
    if (built.intent.kind === 'court.passPhase' && built.intent.phase === '2') {
      // Reopen-staking uses the dedicated court helper (exact phase 2, zero disputesWithoutJurors, no timeout branch).
      const reopen = courtReopenStep(state.court);
      if (reopen.step !== 'reopen-staking') throw new Error(`Jury draw step is not due: ${reopen.reason}.`);
    } else if (!due) throw new Error(`Jury draw step is not due: ${step.step === 'wait' ? `waiting for ${step.reason}` : step.step === 'none' ? step.reason : step.step}.`);
    keeperSortition = pinned;
  }
  const tx = { from: input.from, to: target.address, data: built.data, value: 0n };
  const simulation = await reader.simulate(tx, block.number, built.intent, fundingSimulation);
  if (!simulation || simulation.success !== true || typeof simulation.gas !== 'bigint' || simulation.gas <= 0n || simulation.gas > input.gasCap) throw new Error('Simulation failed, was not run, or exceeded the gas cap.');
  const intent = built.intent;
  if (intent.kind === 'agreement.retrieve' || intent.kind === 'legacyKeeper.advanceClock' || intent.kind === 'legacyKeeper.unstake' || intent.kind === 'identity.defendApplication' || intent.kind === 'identity.challengeMember' || intent.kind === 'identity.defendMember' || intent.kind === 'identity.defaultMember' || intent.kind === 'identity.resolveMember' || intent.kind === 'identity.apply' || intent.kind === 'identity.approveAndApply' || intent.kind === 'identity.depositAndApply' || intent.kind === 'identity.finalize' || intent.kind === 'identity.challengeApplication' || intent.kind === 'identity.defaultApplication' || intent.kind === 'identity.resolveApplication' || intent.kind === 'decision.execute' || intent.kind === 'conviction.execute' || intent.kind === 'conviction.cancel' || intent.kind === 'keeper.ballot' || intent.kind === 'keeper.stake' || intent.kind === 'keeper.collect' || intent.kind === 'keeper.applyQueued' || intent.kind === 'case.openAppeal' || intent.kind === 'case.closeAppeal' || intent.kind === 'case.deliverRuling' || intent.kind === 'case.settleRewards' || intent.kind === 'agreement.sign' || intent.kind === 'agreement.close' || intent.kind === 'agreement.settle' || intent.kind === 'agreement.resolve' || intent.kind === 'agreement.dispute' || intent.kind === 'legacyKeeper.stake' || intent.kind === 'conviction.stake' || intent.kind === 'conviction.stakeAll' || intent.kind === 'conviction.withdraw' || intent.kind === 'conviction.withdrawAll' || intent.kind === 'decision.vote' || intent.kind === 'decision.voteRepresentative' || intent.kind === 'agreement.challenge' || intent.kind === 'decision.newVote' || (intent.kind === 'conviction.addProposal' || intent.kind === 'conviction.addSignalingProposal') || intent.kind === 'token.approve' || intent.kind === 'token.swapApproval' || intent.kind === 'token.legacyApproval' || intent.kind === 'swap.exactInput' || intent.kind === 'swap.exactOutput' || intent.kind === 'identity.fundFee' || intent.kind === 'identity.deposit' || intent.kind === 'identity.approveManager' || intent.kind === 'court.passPhase' || intent.kind === 'case.draw' || intent.kind === 'case.startVoting') {
    const e = simulation.effects;
    if (!e || typeof e.before !== 'bigint' || typeof e.after !== 'bigint') throw new Error('Expected effect was not checked.');
    let expected = false;
    if (intent.kind === 'conviction.stake' || intent.kind === 'legacyKeeper.stake') expected = e.after - e.before === BigInt(intent.amount);
    if (intent.kind === 'keeper.stake') expected = e.expected === -1n ? e.after === e.before + 1n : e.expected === BigInt(intent.target) && e.after === e.expected;
    if (intent.kind === 'keeper.collect') expected = e.before > 0n && e.before === BigInt(intent.amount) && e.after === 0n;
    if (intent.kind === 'keeper.applyQueued') expected = e.after > e.before && e.after - e.before <= BigInt(intent.iterations);
    if (intent.kind === 'keeper.ballot') expected = e.before === 0n && e.after === 1n;
    if (intent.kind === 'case.openAppeal') expected = e.before === 2n && e.after === 3n;
    if (intent.kind === 'case.closeAppeal') expected = e.before === 3n && e.after === 4n;
    if (intent.kind === 'case.deliverRuling' || intent.kind === 'agreement.close') expected = e.before === 0n && e.after === 1n;
    if (intent.kind === 'court.passPhase') expected = intent.phase === '2' ? e.before === 2n && e.after === 0n : e.before === BigInt(intent.phase) && e.after === e.before + 1n;
    if (intent.kind === 'case.draw') expected = e.after > e.before && e.after - e.before <= BigInt(intent.iterations);
    if (intent.kind === 'case.startVoting') expected = e.before === 0n && e.after === 2n;
    if (intent.kind === 'case.settleRewards') expected = e.after > e.before && e.after - e.before <= BigInt(intent.iterations);
    if (intent.kind === 'agreement.sign') expected = e.after === BigInt(intent.settingId);
    if (intent.kind === 'agreement.settle') expected = e.before === 0n && e.after === 1n;
    if (intent.kind === 'agreement.resolve') expected = e.before === 2n && [3n, 4n, 5n].includes(e.after);
    if (intent.kind === 'agreement.dispute') expected = e.before === 0n && e.after === 2n;
    if (intent.kind === 'conviction.stakeAll') expected = typeof e.expected === 'bigint' && e.expected > 0n && e.after - e.before === e.expected;
    if (intent.kind === 'conviction.withdraw') expected = e.before - e.after === BigInt(intent.amount);
    if (intent.kind === 'agreement.retrieve') expected = e.before - e.after === BigInt(intent.amount);
    if (intent.kind === 'legacyKeeper.unstake') expected = e.before - e.after === BigInt(intent.amount);
    if (intent.kind === 'legacyKeeper.advanceClock') expected = e.after > e.before && e.after - e.before <= BigInt(intent.maxTransitions);
    if (intent.kind === 'conviction.withdrawAll') expected = e.before > 0n && e.after === 0n;
    if (intent.kind === 'decision.vote' || intent.kind === 'decision.voteRepresentative') expected = e.after === (intent.supports ? 1n : 2n);
    if (intent.kind === 'decision.execute' || intent.kind === 'conviction.execute') expected = e.before !== 3n && e.after === 3n;
    if (intent.kind === 'conviction.cancel') expected = e.before !== 2n && e.after === 2n;
    if (intent.kind === 'agreement.challenge' || intent.kind === 'decision.newVote' || (intent.kind === 'conviction.addProposal' || intent.kind === 'conviction.addSignalingProposal')) expected = typeof e.expected === 'bigint' && e.expected >= 0n && e.after - e.before === e.expected;
    if (intent.kind === 'token.approve' || intent.kind === 'token.swapApproval' || intent.kind === 'token.legacyApproval') expected = e.after === BigInt(intent.amount);
    if (intent.kind === 'swap.exactInput') expected = e.after - e.before >= BigInt(intent.limit) && e.after > e.before;
    if (intent.kind === 'swap.exactOutput') expected = e.after - e.before === BigInt(intent.amount);
    if (intent.kind === 'identity.fundFee' || intent.kind === 'identity.deposit') expected = e.after - e.before === BigInt(intent.amount);
    if (intent.kind === 'identity.approveManager') expected = e.before < BigInt(intent.amount) && e.after === BigInt(intent.amount);
    if (intent.kind === 'identity.apply' || intent.kind === 'identity.approveAndApply' || intent.kind === 'identity.depositAndApply') expected = e.after > e.before;
    if (intent.kind === 'identity.finalize') expected = e.before === 1n && e.after === 3n;
    if (intent.kind === 'identity.challengeApplication') expected = e.before === 1n && e.after === 2n;
    if (intent.kind === 'identity.defaultApplication' || intent.kind === 'identity.resolveApplication') expected = e.before === 2n && (e.after === 3n || e.after === 4n);
    if (intent.kind === 'identity.defendApplication') expected = e.before === 0n && e.after === BigInt(input.from);
    if (intent.kind === 'identity.challengeMember') expected = e.before === 0n && e.after > 0n;
    if (intent.kind === 'identity.defendMember') expected = e.before === 1n && e.after === 2n;
    if (intent.kind === 'identity.defaultMember') expected = e.before === 1n && e.after === 4n;
    if (intent.kind === 'identity.resolveMember') expected = e.before === 2n && (e.after === 3n || e.after === 4n);
    if (!expected) throw new Error(`Expected effect mismatch for ${intent.kind}: before ${e.before}, after ${e.after}${e.expected !== undefined ? `, expected change ${e.expected}` : ''}.`);
  }
  const collateralAtRisk = legacyCollateral?.required.toString() ?? ((intent.kind === 'agreement.challenge' || intent.kind === 'decision.newVote' || (intent.kind === 'conviction.addProposal' || intent.kind === 'conviction.addSignalingProposal')) ? simulation.effects?.expected?.toString() : undefined);
  const expectedStake = intent.kind === 'conviction.stakeAll' ? simulation.effects?.expected?.toString() : undefined;
  const finalHash = await reader.getBlockHash(block.number);
  if (!finalHash || !same(finalHash, block.hash)) throw new Error('Simulation block changed.');
  return { deployment: deployment.label, from: input.from, to: target.address, data: built.data, value: '0', intent, ...(fundingIntent ? { fundingIntent } : {}), ...(keeperSortition ? { keeperSortition } : {}), ...(collateralAtRisk !== undefined ? { collateralAtRisk } : {}), ...(legacyCollateral?.token ? { collateralToken: legacyCollateral.token } : {}), ...(expectedStake !== undefined ? { expectedStake } : {}), contract, method: built.method, simulation: { blockNumber: block.number.toString(), blockHash: block.hash, gas: simulation.gas.toString(), status: 'success' } };
}
