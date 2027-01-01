import { decodeEventLog, parseAbi, toEventSelector, type Abi, type Address, type Hex } from 'viem';
import { convictionVotingAbi } from './abis/convictionVoting.js';
import { disputableVotingAbi } from './abis/disputableVoting.js';
import { agreementAbi } from './abis/agreement.js';
import type { CheckedTransaction } from './check-transaction.js';
import { buildIntent } from './intents.js';
import { validateDeployment, type Deployment } from './deployments.js';
import { IDENTITY_BOND, identityManagerAbi } from './identity-abis.js';
import { adapterEventsAbi } from './kleros-abis.js';
const extra = parseAbi(['event Transfer(address indexed from,address indexed to,uint256 value)', 'event Deposited(address indexed account,uint256 amount)', 'event ApplicationSubmitted(uint256 indexed applicationId,address indexed account,address indexed applicant,bytes32 evidenceHash,uint64 challengeDeadline)', 'event ApplicationChallenged(uint256 indexed applicationId,address indexed challenger,uint256 disputeId,bytes32 evidenceHash)', 'event ApplicationDefended(uint256 indexed applicationId,address indexed defender,bytes32 evidenceHash)', 'event ApplicationFinalized(uint256 indexed applicationId,address indexed account)', 'event ApplicationRejected(uint256 indexed applicationId,address indexed account)', 'event MemberChallengeSubmitted(uint256 indexed challengeId,address indexed member,address indexed challenger,bytes32 evidenceHash)', 'event MemberChallengeDefended(uint256 indexed challengeId,address indexed defender,uint256 disputeId,bytes32 evidenceHash)', 'event MemberChallengeResolved(uint256 indexed challengeId,address indexed member,uint256 ruling)', 'event NewPeriod(uint256 indexed _disputeID,uint8 _period)', 'event JurorRewardPenalty(address indexed _account,uint256 indexed _disputeID,uint256 indexed _roundID,uint256 _degreeOfCoherencyPnk,uint256 _degreeOfCoherencyFee,int256 _amountPnk,int256 _amountFee,address _feeToken)', 'event RulingExecuted(address indexed _arbitrable,uint256 indexed _disputeID,uint256 _ruling)', 'event Ruled(address indexed arbitrator,uint256 indexed disputeId,uint256 ruling)', 'event Approval(address indexed owner,address indexed spender,uint256 value)', 'event StakeSet(address indexed _address,uint256 _courtID,uint256 _amount,uint256 _amountAllCourts)', 'event StakeDelayed(address indexed _address,uint96 indexed _courtID,uint256 _amount)', 'event VoteCast(uint256 indexed _coreDisputeID,address indexed _juror,uint256[] _voteIDs,uint256 indexed _choice,string _justification)', 'event EvidenceSubmitted(uint256 indexed disputeId,address indexed submitter,bytes evidence)']);
const keeperEvents = parseAbi(['event JurorActivated(address indexed juror,uint64 fromTermId,uint256 amount,address sender)', 'event JurorDeactivationRequested(address indexed juror,uint64 availableTermId,uint256 amount)', 'event Staked(address indexed user,uint256 amount,uint256 total,bytes data)', 'event Unstaked(address indexed user,uint256 amount,uint256 total,bytes data)', 'event Heartbeat(uint64 previousTermId,uint64 currentTermId)', 'event VoteCommitted(uint256 indexed voteId,address indexed voter,bytes32 commitment)', 'event VoteRevealed(uint256 indexed voteId,address indexed voter,uint8 outcome,address revealer)', 'event RulingAppealed(uint256 indexed disputeId,uint256 indexed roundId,uint8 ruling)', 'event RulingAppealConfirmed(uint256 indexed disputeId,uint256 indexed roundId,uint64 indexed draftTermId,uint256 jurorsNumber)', 'event RewardSettled(uint256 indexed disputeId,uint256 indexed roundId,address juror,uint256 tokens,uint256 fees)']);
const collateralEvents = parseAbi(['event LockAllowanceChanged(address indexed user,address indexed lockManager,uint256 allowance)']);
const drawEvents = parseAbi(['event NewPhase(uint8 _phase)', 'event Draw(address indexed _address,uint256 indexed _disputeID,uint256 _roundID,uint256 _voteID)']);
const moduleEvents = parseAbi(['event StakeDelayedExecutionFailed(address indexed _address,uint96 indexed _courtID,uint256 _amount)', 'event LeftoverPNKWithdrawn(address indexed _account,uint256 _amount)']);
const abi: Abi = [...identityManagerAbi.filter(item => item.type === 'event'), ...convictionVotingAbi, ...disputableVotingAbi, ...agreementAbi, ...extra, ...keeperEvents, ...collateralEvents, ...moduleEvents, ...drawEvents];
type Log = { address: Address; data: Hex; topics: readonly Hex[]; removed?: boolean | undefined; transactionHash?: Hex | null | undefined; blockHash?: Hex | null | undefined };
type Receipt = { status: 'success' | 'reverted'; logs: readonly Log[]; transactionHash?: Hex | undefined; blockHash?: Hex | undefined; from?: Address | undefined; to?: Address | null | undefined };
const same = (a: unknown, b: unknown) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();
const num = (a: unknown, b: string) => typeof a === 'bigint' && a === BigInt(b);
const WORD_32 = /^0x[0-9a-fA-F]{64}$/;
const UINT8_WORD = /^0x0{62}[0-9a-fA-F]{2}$/;
const newPeriodEvent = parseAbi(['event NewPeriod(uint256 indexed _disputeID,uint8 _period)']);
const newPhaseEvent = parseAbi(['event NewPhase(uint8 _phase)']);
const NEW_PERIOD_TOPIC = toEventSelector('NewPeriod(uint256,uint8)').toLowerCase();
const NEW_PHASE_TOPIC = toEventSelector('NewPhase(uint8)').toLowerCase();
/** A verified direct step transaction whose single pinned event advanced a different eligible period
 * or phase than the intent named. Callers that do not handle this explicitly keep refusing the receipt. */
export class ReceiptDivergence extends Error {
  constructor(readonly scope: 'period' | 'phase', readonly expected: number, readonly observed: number, readonly coreId?: string) {
    super(`Receipt advanced ${scope} ${observed} instead of ${expected}.`);
  }
}
type StepIntent = { kind: 'case.openAppeal' | 'case.closeAppeal' | 'case.startVoting'; coreId: string } | { kind: 'court.passPhase'; phase: string };
function checkStepReceipt(tx: CheckedTransaction, intent: StepIntent, receipt: Receipt): void {
  if ((receipt.from !== undefined && !same(receipt.from, tx.from)) || (receipt.to !== undefined && !same(receipt.to, tx.to))) {
    throw new Error('Receipt transaction does not match the intent.');
  }
  const isPhase = intent.kind === 'court.passPhase';
  if (isPhase && (!tx.keeperSortition || !same(tx.to, tx.keeperSortition) || (intent.phase !== '0' && intent.phase !== '1' && intent.phase !== '2'))) {
    throw new Error('Receipt events do not match the intent.');
  }
  const emitter = isPhase ? tx.keeperSortition! : tx.to;
  const eventTopic = isPhase ? NEW_PHASE_TOPIC : NEW_PERIOD_TOPIC;
  // Guard raw topic0 + pinned emitter multiplicity BEFORE decoding so mixed, duplicate or malformed same-event logs refuse.
  const candidates = receipt.logs.filter(log => same(log.address, emitter) && log.topics.length > 0 && same(log.topics[0], eventTopic));
  if (candidates.length !== 1) throw new Error('Receipt events do not match the intent.');
  const log = candidates[0]!;
  if (log.removed === true || log.transactionHash === null || log.blockHash === null) throw new Error('Receipt events do not match the intent.');
  if (receipt.transactionHash !== undefined && !same(log.transactionHash, receipt.transactionHash)) throw new Error('Receipt events do not match the intent.');
  if (receipt.blockHash !== undefined && !same(log.blockHash, receipt.blockHash)) throw new Error('Receipt events do not match the intent.');
  if (log.topics.length !== (isPhase ? 1 : 2) || !log.topics.every(topic => WORD_32.test(topic)) || !UINT8_WORD.test(log.data)) {
    throw new Error('Receipt events do not match the intent.');
  }
  if (isPhase) {
    let decoded: { eventName: string; args: { _phase: number } };
    try { decoded = decodeEventLog({ abi: newPhaseEvent, data: log.data, topics: [log.topics[0]!] as [Hex], strict: true }) as { eventName: string; args: { _phase: number } }; }
    catch { throw new Error('Receipt events do not match the intent.'); }
    const observed = decoded.args._phase;
    if (decoded.eventName !== 'NewPhase' || typeof observed !== 'number' || !Number.isInteger(observed) || observed < 0 || observed > 2) {
      throw new Error('Receipt events do not match the intent.');
    }
    const expected = intent.phase === '2' ? 0 : Number(intent.phase) + 1;
    if (observed === expected) return;
    throw new ReceiptDivergence('phase', expected, observed);
  }
  let decoded: { eventName: string; args: { _disputeID: bigint; _period: number } };
  try { decoded = decodeEventLog({ abi: newPeriodEvent, data: log.data, topics: [log.topics[0]!, log.topics[1]!] as [Hex, Hex], strict: true }) as { eventName: string; args: { _disputeID: bigint; _period: number } }; }
  catch { throw new Error('Receipt events do not match the intent.'); }
  const { _disputeID, _period: observed } = decoded.args;
  if (decoded.eventName !== 'NewPeriod' || !num(_disputeID, intent.coreId) || typeof observed !== 'number' || !Number.isInteger(observed) || observed < 0 || observed > 4) {
    throw new Error('Receipt events do not match the intent.');
  }
  const expected = intent.kind === 'case.startVoting' ? 2 : intent.kind === 'case.openAppeal' ? 3 : 4;
  if (observed === expected) return;
  throw new ReceiptDivergence('period', expected, observed, intent.coreId);
}
/** Refuse receipts without a matching event from the pinned emitting contract. */
export function checkReceipt(tx: CheckedTransaction, deployment: Deployment, receipt: Receipt): void {
  validateDeployment(deployment);
  if (receipt.status !== 'success' || tx.deployment !== deployment.label || !(same(deployment.contracts[tx.contract]?.address, tx.to) || (tx.contract === 'KeeperSortition' && same(tx.keeperSortition, tx.to)) || (tx.contract === 'SwapToken' && Object.values(deployment.tokens ?? {}).some(address => same(address, tx.to))))) throw new Error('Receipt failed or deployment changed.');
  const collateral = deployment.collateralSpender;
  if (!collateral) throw new Error('Pinned collateral contract is missing.');
  const legacySpender = tx.fundingIntent?.kind === 'legacyKeeper.stake' ? deployment.contracts.LegacyKeeperRegistry?.address : tx.fundingIntent?.kind === 'legacyKeeper.appeal' || tx.fundingIntent?.kind === 'legacyKeeper.confirmAppeal' ? deployment.contracts.LegacyDisputeManager?.address : undefined;
  if (tx.intent.kind === 'token.legacyApproval') {
    if (!legacySpender || !tx.fundingIntent) throw new Error('Receipt Keeper funding action is missing.');
    const funding = buildIntent(tx.fundingIntent, {});
    if (!same(deployment.contracts[funding.contract]?.address, legacySpender)) throw new Error('Receipt Keeper funding target mismatch.');
  }
  const rebuilt = buildIntent(tx.intent, { collateral, agreementStake:deployment.contracts.AgreementStaking?.address, conviction: deployment.contracts.ConvictionVoting?.address, keeper: deployment.contracts.KeeperCore?.address, identityStake: deployment.contracts.IdentityStakeRegistry?.address, identityManager: deployment.contracts.IdentityRegistry?.address, identityArbitrator: deployment.contracts.IdentityArbitrator?.address, swapRouter: deployment.contracts.SwapRouter?.address, legacySpender });
  if ((tx.intent.kind === 'agreement.approveAndStake' || tx.intent.kind === 'agreement.stakeCollateral' || tx.intent.kind === 'agreement.allowCollateralManager' || tx.intent.kind === 'agreement.increaseCollateralAllowance' || (tx.intent.kind === 'token.approve' && tx.intent.funding === 'agreement.staking')) && (!tx.fundingIntent || !['conviction.addProposal','conviction.addSignalingProposal','decision.newVote'].includes(tx.fundingIntent.kind))) throw new Error('Receipt collateral sequence requires its funded action.');
  if ((tx.intent.kind === 'token.swapApproval' || tx.intent.kind === 'token.legacyApproval') && !same(tx.intent.token, tx.to)) throw new Error('Receipt approval token mismatch.');
  if (rebuilt.contract !== tx.contract || rebuilt.method !== tx.method || !same(rebuilt.data, tx.data) || tx.value !== '0') throw new Error('Receipt transaction does not match the intent.');
  const intent = tx.intent;
  if ((intent.kind === 'swap.exactInput' || intent.kind === 'swap.exactOutput') && intent.path.some(token => !Object.values(deployment.tokens ?? {}).some(address => same(address, token)))) throw new Error('Receipt swap path contains an unlisted token.');
  // passPeriod/passPhase calldata does not encode the target step. Enforce unique pinned event BEFORE generic .some().
  if (intent.kind === 'court.passPhase') return checkStepReceipt(tx, intent, receipt);
  if (intent.kind === 'case.openAppeal' || intent.kind === 'case.closeAppeal' || intent.kind === 'case.startVoting') return checkStepReceipt(tx, { kind: intent.kind, coreId: intent.coreId }, receipt);
  const matched = receipt.logs.some(log => {
    let event: { eventName: string; args?: unknown };
    if (!log.topics.length) return false;
    try { event = decodeEventLog({ abi, data: log.data, topics: [...log.topics] as [Hex, ...Hex[]] }) as { eventName: string; args?: unknown }; } catch { return false; }
    const a = event.args as Record<string, unknown> | undefined;
    if (!a) return false;
    if (intent.kind === 'agreement.evidence') return deployment.agreementArbitrators.some(x => same(log.address, x)) && event.eventName === 'EvidenceSubmitted' && num(a.disputeId, intent.disputeId) && same(a.submitter, tx.from) && same(a.evidence, intent.evidence);
    if (intent.kind === 'keeper.collect') return same(log.address, tx.keeperSortition) && event.eventName === 'LeftoverPNKWithdrawn' && same(a._account, intent.account) && same(intent.account, tx.from) && num(a._amount, intent.amount);
    if (intent.kind === 'keeper.applyQueued') return same(log.address, tx.keeperSortition) && ['StakeSet', 'StakeDelayedExecutionFailed'].includes(event.eventName);
    if (intent.kind === 'keeper.stake') return same(log.address, tx.keeperSortition) && ['StakeSet', 'StakeDelayed'].includes(event.eventName) && same(a._address, tx.from) && num(a._courtID, intent.courtId) && num(a._amount, intent.target);
    if (intent.kind === 'swap.exactInput' || intent.kind === 'swap.exactOutput') return same(log.address, intent.path[intent.path.length - 1]) && event.eventName === 'Transfer' && same(a.to, intent.recipient) && typeof a.value === 'bigint' && (intent.kind === 'swap.exactInput' ? a.value >= BigInt(intent.limit) : a.value === BigInt(intent.amount));
    if (intent.kind === 'agreement.approveAndStake') return same(log.address,deployment.contracts.AgreementStaking?.address) && event.eventName === 'Staked' && same(a.user,tx.from) && num(a.amount,intent.amount) && same(a.data,'0x');
    if (intent.kind === 'identity.approveAndApply') return same(log.address, deployment.contracts.IdentityRegistry?.address) && event.eventName === 'ApplicationSubmitted' && same(a.account, tx.from) && same(a.applicant, tx.from) && same(a.evidenceHash, intent.evidenceHash);
    if (!same(log.address, tx.to)) return false;
    switch (intent.kind) {
      case 'decision.vote': return event.eventName === 'CastVote' && num(a.voteId, intent.voteId) && same(a.voter, tx.from) && a.supports === intent.supports;
      case 'decision.voteRepresentative': return event.eventName === 'CastVote' && num(a.voteId, intent.voteId) && same(a.voter, intent.principal) && same(a.caster, tx.from) && a.supports === intent.supports;
      case 'decision.execute': return event.eventName === 'ExecuteVote' && num(a.voteId, intent.voteId);
      case 'decision.newVote': return event.eventName === 'StartVote' && same(a.creator, tx.from) && same(a.executionScript, intent.executionScript) && same(a.context, intent.context);
      case 'conviction.stake': return event.eventName === 'StakeAdded' && same(a.entity, tx.from) && num(a.id, intent.proposalId) && num(a.amount, intent.amount);
      case 'conviction.stakeAll': return event.eventName === 'StakeAdded' && same(a.entity, tx.from) && num(a.id, intent.proposalId) && tx.expectedStake !== undefined && num(a.amount, tx.expectedStake);
      case 'conviction.withdraw': return event.eventName === 'StakeWithdrawn' && same(a.entity, tx.from) && num(a.id, intent.proposalId) && num(a.amount, intent.amount);
      case 'conviction.withdrawAll': return event.eventName === 'StakeWithdrawn' && same(a.entity, tx.from) && num(a.id, intent.proposalId) && a.tokensStaked === 0n;
      case 'conviction.execute': return event.eventName === 'ProposalExecuted' && num(a.id, intent.proposalId);
      case 'conviction.cancel': return event.eventName === 'ProposalCancelled' && num(a.proposalId, intent.proposalId);
      case 'conviction.addSignalingProposal': return event.eventName === 'ProposalAdded' && same(a.entity, tx.from) && a.title === intent.title && same(a.link, intent.link) && num(a.amount, '0') && a.stable === false && same(a.beneficiary, '0x0000000000000000000000000000000000000000');
      case 'conviction.addProposal': return event.eventName === 'ProposalAdded' && same(a.entity, tx.from) && a.title === intent.title && same(a.link, intent.link) && num(a.amount, intent.amount) && a.stable === intent.stable && same(a.beneficiary, intent.beneficiary);
      case 'agreement.retrieve': return event.eventName === 'Unstaked' && same(a.user, tx.from) && num(a.amount, intent.amount) && same(a.data, '0x');
      case 'agreement.sign': return event.eventName === 'Signed' && same(a.signer, tx.from) && num(a.settingId, intent.settingId);
      case 'agreement.stakeCollateral': return event.eventName === 'Staked' && same(a.user, tx.from) && num(a.amount,intent.amount) && same(a.data,'0x');
      case 'agreement.allowCollateralManager': return event.eventName === 'LockAllowanceChanged' && same(a.user,tx.from) && same(a.lockManager,collateral) && num(a.allowance,intent.amount);
      case 'agreement.increaseCollateralAllowance': return event.eventName === 'LockAllowanceChanged' && same(a.user,tx.from) && same(a.lockManager,collateral) && typeof a.allowance === 'bigint' && a.allowance > BigInt(intent.amount);
      case 'agreement.challenge': return event.eventName === 'ActionChallenged' && num(a.actionId, intent.actionId);
      case 'agreement.settle': return event.eventName === 'ActionSettled' && num(a.actionId, intent.actionId);
      case 'agreement.dispute': return event.eventName === 'ActionDisputed' && num(a.actionId, intent.actionId);
      case 'agreement.close': return event.eventName === 'ActionClosed' && num(a.actionId, intent.actionId);
      case 'token.approve': return event.eventName === 'Approval' && same(a.owner, tx.from) && same(a.spender, intent.funding === 'conviction.stake' ? deployment.contracts.ConvictionVoting?.address : intent.funding === 'keeper.stake' ? deployment.contracts.KeeperCore?.address : intent.funding === 'identity.deposit' ? deployment.contracts.IdentityStakeRegistry?.address : intent.funding === 'identity.depositAndApply' ? deployment.contracts.IdentityRegistry?.address : intent.funding === 'agreement.staking' ? deployment.contracts.AgreementStaking?.address : deployment.collateralSpender) && num(a.value, intent.amount);
      case 'token.swapApproval': return event.eventName === 'Approval' && same(a.owner, tx.from) && same(a.spender, deployment.contracts.SwapRouter?.address) && num(a.value, intent.amount);
      case 'token.legacyApproval': return !!legacySpender && event.eventName === 'Approval' && same(a.owner, tx.from) && same(a.spender, legacySpender) && num(a.value, intent.amount);
      case 'identity.fundFee': return event.eventName === 'Transfer' && same(a.from, tx.from) && same(a.to, deployment.contracts.IdentityArbitrator?.address) && num(a.value, intent.amount);
      case 'identity.deposit': return event.eventName === 'Deposited' && same(a.account, tx.from) && num(a.amount, intent.amount);
      case 'identity.approveManager': return event.eventName === 'ManagerApproved' && same(a.account, tx.from) && same(a.context, IDENTITY_BOND) && same(a.manager, deployment.contracts.IdentityRegistry?.address) && num(a.amount, intent.amount);
      case 'identity.apply': return event.eventName === 'ApplicationSubmitted' && same(a.applicant, tx.from) && same(a.evidenceHash, intent.evidenceHash);
      case 'identity.depositAndApply': return event.eventName === 'ApplicationSubmitted' && same(a.account, tx.from) && same(a.applicant, tx.from) && same(a.evidenceHash, intent.evidenceHash);
      case 'identity.challengeApplication': return event.eventName === 'ApplicationChallenged' && num(a.applicationId, intent.id) && same(a.challenger, tx.from) && same(a.evidenceHash, intent.evidenceHash);
      case 'identity.defendApplication': return event.eventName === 'ApplicationDefended' && num(a.applicationId, intent.id) && same(a.defender, tx.from) && same(a.evidenceHash, intent.evidenceHash);
      case 'identity.challengeMember': return event.eventName === 'MemberChallengeSubmitted' && same(a.member, intent.member) && same(a.challenger, tx.from) && same(a.evidenceHash, intent.evidenceHash);
      case 'identity.defendMember': return event.eventName === 'MemberChallengeDefended' && num(a.challengeId, intent.id) && same(a.defender, tx.from) && same(a.evidenceHash, intent.evidenceHash);
      case 'identity.finalize': case 'identity.defaultApplication': case 'identity.resolveApplication': return ['ApplicationFinalized', 'ApplicationRejected'].includes(event.eventName) && num(a.applicationId, intent.id);
      case 'identity.defaultMember': case 'identity.resolveMember': return event.eventName === 'MemberChallengeResolved' && num(a.challengeId, intent.id);
      case 'case.draw': return same(log.address, tx.to) && event.eventName === 'Draw' && num(a._disputeID, intent.coreId);
      case 'case.settleRewards': return event.eventName === 'JurorRewardPenalty' && num(a._disputeID, intent.coreId) && num(a._roundID, intent.round);
      case 'case.deliverRuling': return event.eventName === 'RulingExecuted' && num(a._disputeID, intent.coreId);
      case 'agreement.resolve': return event.eventName === 'Ruled' && num(a.disputeId, intent.disputeId) && deployment.agreementArbitrators.some(arbitrator => same(a.arbitrator, arbitrator));
      case 'keeper.ballot': return event.eventName === 'VoteCast' && num(a._coreDisputeID, intent.disputeId) && same(a._juror, tx.from) && num(a._choice, intent.choice) && a._justification === intent.justification && Array.isArray(a._voteIDs) && a._voteIDs.length === intent.voteIds.length && a._voteIDs.every((x, i) => num(x, intent.voteIds[i]!));
      case 'legacyKeeper.activate': return event.eventName === 'JurorActivated' && same(a.juror, tx.from) && same(a.sender, tx.from) && num(a.amount, intent.amount);
      case 'legacyKeeper.stake': return event.eventName === 'Staked' && same(a.user, intent.keeper) && num(a.amount, intent.amount) && same(a.data, '0x');
      case 'legacyKeeper.deactivate': return event.eventName === 'JurorDeactivationRequested' && same(a.juror, tx.from) && num(a.amount, intent.amount);
      case 'legacyKeeper.unstake': return event.eventName === 'Unstaked' && same(a.user, tx.from) && num(a.amount, intent.amount) && same(a.data, '0x');
      case 'legacyKeeper.advanceClock': return event.eventName === 'Heartbeat' && typeof a.previousTermId === 'bigint' && typeof a.currentTermId === 'bigint' && a.currentTermId > a.previousTermId && a.currentTermId - a.previousTermId <= BigInt(intent.maxTransitions);
      case 'legacyKeeper.commit': return event.eventName === 'VoteCommitted' && num(a.voteId, intent.voteId) && same(a.voter, tx.from) && same(a.commitment, intent.commitment);
      case 'legacyKeeper.reveal': return event.eventName === 'VoteRevealed' && num(a.voteId, intent.voteId) && same(a.voter, intent.keeper) && a.outcome === Number(intent.outcome) && same(a.revealer, tx.from);
      case 'legacyKeeper.appeal': return event.eventName === 'RulingAppealed' && num(a.disputeId, intent.disputeId) && num(a.roundId, intent.roundId) && a.ruling === Number(intent.ruling);
      case 'legacyKeeper.confirmAppeal': return event.eventName === 'RulingAppealConfirmed' && num(a.disputeId, intent.disputeId) && typeof a.roundId === 'bigint' && a.roundId === BigInt(intent.roundId) + 1n;
      case 'legacyKeeper.claimReward': return event.eventName === 'RewardSettled' && num(a.disputeId, intent.disputeId) && num(a.roundId, intent.roundId) && same(a.juror, intent.keeper);
    }
  });
  if (!matched) throw new Error('Receipt events do not match the intent.');
  if (intent.kind === 'identity.approveAndApply') {
    const deposited = receipt.logs.some(log => {
      if (!same(log.address, deployment.contracts.IdentityStakeRegistry?.address) || !log.topics.length) return false;
      try {
        const e = decodeEventLog({ abi: extra, data: log.data, topics: [...log.topics] as [Hex, ...Hex[]] });
        return e.eventName === 'Deposited' && same(e.args.account, tx.from) && num(e.args.amount, intent.amount);
      } catch { return false; }
    });
    if (!deposited) throw new Error('Receipt deposit event does not match the intent.');
  }
  if (intent.kind === 'case.draw') {
    // Every Draw from the core must be this dispute, one round, consecutive seats, and no more than the reviewed iterations (KlerosCore.sol:826-836).
    const draws = receipt.logs.flatMap(log => { if (!same(log.address, tx.to) || !log.topics.length) return []; try { const e = decodeEventLog({ abi: drawEvents, data: log.data, topics: [...log.topics] as [Hex, ...Hex[]] }); return e.eventName === 'Draw' ? [e.args] : []; } catch { return []; } });
    const first = draws[0];
    if (!first || draws.length > Number(intent.iterations) || draws.some((d, i) => d._disputeID !== BigInt(intent.coreId) || d._roundID !== first._roundID || d._voteID !== first._voteID + BigInt(i))) throw new Error('Receipt draw events do not match the case.');
  }
  if (intent.kind === 'swap.exactInput' || intent.kind === 'swap.exactOutput') {
    const inputTransfer = receipt.logs.some(log => {
      if (!same(log.address, intent.path[0]) || !log.topics.length) return false;
      try {
        const e = decodeEventLog({ abi: extra, data: log.data, topics: [...log.topics] as [Hex, ...Hex[]] });
        if (e.eventName !== 'Transfer') return false;
        return same(e.args.from, tx.from) && (intent.kind === 'swap.exactInput' ? e.args.value === BigInt(intent.amount) : e.args.value > 0n && e.args.value <= BigInt(intent.limit));
      } catch { return false; }
    });
    if (!inputTransfer) throw new Error('Receipt swap input transfer does not match the intent.');
  }
}

export type AgreementAutoResolveOutcome =
  | { status: 'resolved'; disputeId: string; coreId: string }
  | { status: 'failed'; disputeId: string; coreId: string; reason: Hex }
  | null;

const ruledEventAbi = parseAbi(['event Ruled(address indexed arbitrator,uint256 indexed disputeId,uint256 ruling)']);

/** Best-effort parse of KlerosAgreementAdapter v0.3.0 auto-resolution events in a deliverRuling receipt.
 * Returns null for v0.2.0 receipts (no event), spoofed emitters, ambiguous logs, or resolved events missing Agreement.Ruled. */
export function parseAgreementAutoResolve(receipt: Receipt, deployment: Deployment, coreId: string): AgreementAutoResolveOutcome {
  if (receipt.status !== 'success') return null;
  const logValid = (log: Log) =>
    log.removed !== true &&
    log.transactionHash !== null &&
    log.blockHash !== null &&
    (receipt.transactionHash === undefined || same(log.transactionHash, receipt.transactionHash)) &&
    (receipt.blockHash === undefined || same(log.blockHash, receipt.blockHash));
  const matches: Array<{ eventName: 'AgreementAutoResolved'; emitter: Address; disputeId: bigint } | { eventName: 'AgreementAutoResolveFailed'; emitter: Address; disputeId: bigint; reason: Hex }> = [];
  for (const log of receipt.logs) {
    if (!logValid(log) || !log.topics.length || !deployment.agreementArbitrators.some(a => same(log.address, a))) continue;
    try {
      const e = decodeEventLog({ abi: adapterEventsAbi, data: log.data, topics: [...log.topics] as [Hex, ...Hex[]], strict: true });
      if (e.eventName === 'AgreementAutoResolved' && num(e.args.coreId, coreId)) {
        matches.push({ eventName: 'AgreementAutoResolved', emitter: log.address, disputeId: e.args.disputeId });
      } else if (e.eventName === 'AgreementAutoResolveFailed' && num(e.args.coreId, coreId)) {
        matches.push({ eventName: 'AgreementAutoResolveFailed', emitter: log.address, disputeId: e.args.disputeId, reason: e.args.reason });
      }
    } catch { /* unrelated log */ }
  }
  if (matches.length !== 1) return null;
  const match = matches[0]!;
  if (match.eventName === 'AgreementAutoResolveFailed') {
    return { status: 'failed', disputeId: String(match.disputeId), coreId, reason: match.reason };
  }
  const agreement = deployment.contracts.Agreement?.address;
  if (agreement) {
    const ruled = receipt.logs.some(log => {
      if (!logValid(log) || !log.topics.length || !same(log.address, agreement)) return false;
      try {
        const e = decodeEventLog({ abi: ruledEventAbi, data: log.data, topics: [...log.topics] as [Hex, ...Hex[]], strict: true });
        return e.eventName === 'Ruled' && same(e.args.arbitrator, match.emitter) && e.args.disputeId === match.disputeId;
      } catch { return false; }
    });
    if (!ruled) return null;
  }
  return { status: 'resolved', disputeId: String(match.disputeId), coreId };
}
