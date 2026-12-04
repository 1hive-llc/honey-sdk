export const profileActions = ['decision.voteRepresentative', 'conviction.stake', 'conviction.withdraw', 'conviction.withdrawAll', 'agreement.sign', 'decision.newVote', 'conviction.addProposal', 'conviction.addSignalingProposal', 'agreement.challenge', 'agreement.dispute', 'agreement.settle', 'agreement.evidence', 'agreement.close'] as const;
export type ProfileAction = typeof profileActions[number];
export type Mode = 'auto' | 'confirm';
export type Profile = {
  actions: Partial<Record<ProfileAction, Mode>>;
  limits: { perProposalBps: number; totalStakeBps: number; dailyMovementBps: number; maxFundingHny: string; collateralBps: number; openProposals: number; openChallenges: number; transactionsPerDay: number; gasBalanceWei: string };
  principals: string[];
  agreementSetting: string | null;
};
const limits: Profile['limits'] = { perProposalBps: 1000, totalStakeBps: 5000, dailyMovementBps: 2000, maxFundingHny: '1000', collateralBps: 5000, openProposals: 3, openChallenges: 2, transactionsPerDay: 20, gasBalanceWei: '1000000000000000000' };
const voter: Profile['actions'] = { 'decision.voteRepresentative': 'auto' };
const curator: Profile['actions'] = { ...voter, 'conviction.stake': 'auto', 'conviction.withdraw': 'auto', 'conviction.withdrawAll': 'auto' };
const participant: Profile['actions'] = { ...curator, 'agreement.sign': 'confirm', 'decision.newVote': 'confirm', 'conviction.addProposal': 'confirm', 'conviction.addSignalingProposal': 'confirm', 'agreement.challenge': 'confirm', 'agreement.dispute': 'confirm', 'agreement.settle': 'confirm', 'agreement.evidence': 'confirm', 'agreement.close': 'auto' };
export function profilePreset(name: 'Observer' | 'Voter' | 'Curator' | 'Participant'): Profile {
  const presets = { Observer: {}, Voter: voter, Curator: curator, Participant: participant };
  if (!Object.hasOwn(presets, name)) throw new Error('Unknown profile.');
  return { actions: { ...presets[name] }, limits: { ...limits }, principals: [], agreementSetting: null };
}
const exactKeys = (value: object, keys: readonly string[]) => Object.keys(value).every(k => keys.includes(k));
const object = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const uint = (x: unknown): x is string => typeof x === 'string' && /^(0|[1-9][0-9]*)$/.test(x);
export function validateProfile(value: unknown): asserts value is Profile {
  if (!object(value) || !exactKeys(value, ['actions', 'limits', 'principals', 'agreementSetting']) || !object(value.actions) || !object(value.limits) || !exactKeys(value.limits, Object.keys(limits)) || Object.keys(value.limits).length !== Object.keys(limits).length || !Array.isArray(value.principals) || value.principals.some(x => typeof x !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(x)) || !(value.agreementSetting === null || uint(value.agreementSetting))) throw new Error('Invalid profile shape or unknown key.');
  for (const [key, mode] of Object.entries(value.actions)) if (!(profileActions as readonly string[]).includes(key) || (mode !== 'auto' && mode !== 'confirm')) throw new Error(`Unknown profile action or mode: ${key}.`);
  for (const [key, val] of Object.entries(value.limits)) {
    if (key === 'maxFundingHny' || key === 'gasBalanceWei') { if (!uint(val)) throw new Error(`Invalid limit ${key}.`); }
    else if (typeof val !== 'number' || !Number.isSafeInteger(val) || val < 0 || (key.endsWith('Bps') && val > 10000)) throw new Error(`Invalid limit ${key}.`);
  }
}
export type ProfileInputs = { principal?: string; agreementSetting?: string; fundingHnyWei?: bigint; perProposalBps: number; totalStakeBps: number; dailyMovementBps: number; collateralBps: number; openProposals: number; openChallenges: number; transactionsPerDay: number; gasBalanceWei: bigint; approvalFor?: ProfileAction; approvalAmount?: bigint; requiredCollateralAmount?: bigint; pinnedSpenderMatches?: boolean; bundledWithAction?: boolean };
/** Fixed restrictions apply independently of configurable profiles. */
export function fixedHotAllowed(intent: { kind: string; funding?: unknown; amount?: unknown; executionScript?: unknown }): boolean {
  if (!(profileActions as readonly string[]).includes(intent.kind) && !['token.approve','agreement.stakeCollateral','agreement.allowCollateralManager','agreement.increaseCollateralAllowance'].includes(intent.kind)) return false;
  if (intent.kind === 'token.approve' && (!uint(intent.amount) || BigInt(intent.amount) === (1n << 256n) - 1n || !['conviction.stake', 'agreement.collateral', 'agreement.staking'].includes(String(intent.funding)))) return false;
  if (intent.kind === 'agreement.retrieve' || intent.kind === 'decision.execute' || intent.kind === 'conviction.execute' || intent.kind.startsWith('keeper.') || intent.kind.startsWith('identity.') || intent.kind === 'token.transfer') return false;
  if (intent.kind === 'token.approve' && intent.funding === 'keeper.stake') return false;
  if (intent.kind === 'decision.newVote' && intent.executionScript !== '0x00000001') return false;
  return true;
}
/** Returns the required hot-key mode, or human when any required evidence or rule fails. */
export function allowed(intent: { kind: string; executionScript?: unknown; amount?: unknown; funding?: unknown; principal?: unknown; settingId?: unknown }, profile: unknown, inputs: ProfileInputs): Mode | 'human' {
  try { validateProfile(profile); } catch { return 'human'; }
  if (!intent || typeof intent.kind !== 'string' || !inputs || typeof inputs !== 'object' || !fixedHotAllowed(intent)) return 'human';
  const l = profile.limits;
  const fields = ['perProposalBps', 'totalStakeBps', 'dailyMovementBps', 'collateralBps', 'openProposals', 'openChallenges', 'transactionsPerDay'] as const;
  if (fields.some(k => !Number.isSafeInteger(inputs[k]) || inputs[k] < 0 || inputs[k] > l[k]) || typeof inputs.gasBalanceWei !== 'bigint' || inputs.gasBalanceWei < 0n || inputs.gasBalanceWei > BigInt(l.gasBalanceWei)) return 'human';
  if (intent.kind === 'decision.newVote' && intent.executionScript !== '0x00000001') return 'human';
  const collateralStep = ['agreement.stakeCollateral','agreement.allowCollateralManager','agreement.increaseCollateralAllowance'].includes(intent.kind) || (intent.kind === 'token.approve' && intent.funding === 'agreement.staking');
  const kind = intent.kind === 'token.approve' || collateralStep ? inputs.approvalFor : intent.kind;
  if (!kind || !(profileActions as readonly string[]).includes(kind)) return 'human';
  if (collateralStep && (!['conviction.addProposal','conviction.addSignalingProposal','decision.newVote'].includes(kind) || !inputs.bundledWithAction || !inputs.pinnedSpenderMatches || !uint(intent.amount) || typeof inputs.approvalAmount !== 'bigint' || BigInt(intent.amount) !== inputs.approvalAmount || inputs.approvalAmount !== inputs.requiredCollateralAmount || inputs.approvalAmount <= 0n || inputs.approvalAmount >= (1n << 256n) - 1n)) return 'human';
  if (intent.kind === 'token.approve' && !collateralStep && intent.funding !== (kind === 'conviction.stake' ? 'conviction.stake' : 'agreement.collateral')) return 'human';
  if (intent.kind === 'token.approve' && (!['conviction.stake', 'agreement.challenge', 'agreement.dispute', 'decision.newVote', 'conviction.addProposal', 'conviction.addSignalingProposal'].includes(kind) || !inputs.bundledWithAction || !inputs.pinnedSpenderMatches || !uint(intent.amount) || typeof inputs.approvalAmount !== 'bigint' || BigInt(intent.amount) !== inputs.approvalAmount || inputs.approvalAmount !== inputs.requiredCollateralAmount || inputs.approvalAmount <= 0n || inputs.approvalAmount >= (1n << 256n) - 1n)) return 'human';
  // A Decision creation bundle must first be validated as a no-op script.
  if (intent.kind === 'token.approve' && kind === 'decision.newVote') return 'human';
  if (kind === 'decision.voteRepresentative' && (typeof intent.principal !== 'string' || !inputs.principal || intent.principal.toLowerCase() !== inputs.principal.toLowerCase() || !profile.principals.some(a => a.toLowerCase() === inputs.principal!.toLowerCase()))) return 'human';
  if (kind === 'agreement.sign' && (profile.agreementSetting === null || intent.settingId !== profile.agreementSetting || inputs.agreementSetting !== profile.agreementSetting)) return 'human';
  if ((kind === 'conviction.stake' || (kind === 'conviction.addProposal' || kind === 'conviction.addSignalingProposal')) && (typeof inputs.fundingHnyWei !== 'bigint' || inputs.fundingHnyWei < 0n || inputs.fundingHnyWei > BigInt(l.maxFundingHny) * 10n ** 18n)) return 'human';
  return profile.actions[kind as ProfileAction] ?? 'human';
}
