import { describe, expect, it } from 'vitest';
import { allowed, fixedHotAllowed, profilePreset, validateProfile, type ProfileInputs } from '../../src/profiles.js';
const inputs: ProfileInputs = { perProposalBps: 0, totalStakeBps: 0, dailyMovementBps: 0, collateralBps: 0, openProposals: 0, openChallenges: 0, transactionsPerDay: 1, gasBalanceWei: 1n };
describe('hot-key profiles', () => {
  it('refuses unknown keys and actions', () => {
    const p = profilePreset('Participant');
    expect(() => validateProfile({ ...p, extra: true })).toThrow('unknown key');
    expect(() => validateProfile({ ...p, actions: { 'keeper.vote': 'auto' } })).toThrow('Unknown profile action');
    expect(allowed({ kind: 'keeper.vote' }, p, inputs)).toBe('human');
    expect(allowed({ kind: 'decision.execute' }, p, inputs)).toBe('human');
    expect(allowed({ kind: 'identity.action' }, p, inputs)).toBe('human');
    expect(fixedHotAllowed({ kind: 'arbitrary' })).toBe(false);
    expect(fixedHotAllowed({ kind: 'decision.vote' })).toBe(false);
    expect(fixedHotAllowed({ kind: 'case.openAppeal' })).toBe(false);
    expect(fixedHotAllowed({ kind: 'identity.apply' })).toBe(false);
    expect(fixedHotAllowed({ kind: 'agreement.resolve' })).toBe(false);
    expect(fixedHotAllowed({ kind: 'agreement.retrieve', amount: '1' })).toBe(false);
    expect(fixedHotAllowed({ kind: 'conviction.cancel' })).toBe(false);
    expect(fixedHotAllowed({ kind: 'conviction.stakeAll' })).toBe(false);
    expect(fixedHotAllowed({ kind: 'swap.exactInput' })).toBe(false);
    expect(fixedHotAllowed({ kind: 'token.swapApproval', amount: '1' })).toBe(false);
    expect(fixedHotAllowed({ kind: 'legacyKeeper.activate', amount: '1' })).toBe(false);
    expect(fixedHotAllowed({ kind: 'legacyKeeper.commit' })).toBe(false);
    expect(fixedHotAllowed({ kind: 'token.legacyApproval', amount: '1' })).toBe(false);
    expect(fixedHotAllowed({ kind: 'token.approve', funding: 'agreement.collateral', amount: ((1n << 256n) - 1n).toString() })).toBe(false);
    expect(allowed({ kind: 'token.approve', amount: '10', funding: 'keeper.stake' }, p, { ...inputs, approvalFor: 'conviction.stake', bundledWithAction: true, pinnedSpenderMatches: true, approvalAmount: 10n, requiredCollateralAmount: 10n, fundingHnyWei: 0n })).toBe('human');
  });
  it('inherits approved modes and enforces limits', () => {
    for (const name of ['Observer', 'Voter', 'Curator'] as const) expect(allowed({kind:'conviction.addSignalingProposal'}, profilePreset(name), {...inputs, fundingHnyWei:0n})).toBe('human');
    expect(allowed({kind:'conviction.addSignalingProposal'}, profilePreset('Participant'), {...inputs, fundingHnyWei:0n})).toBe('confirm');
    expect(allowed({ kind: 'agreement.close' }, profilePreset('Participant'), inputs)).toBe('auto');
    expect(allowed({ kind: 'agreement.challenge' }, profilePreset('Participant'), inputs)).toBe('confirm');
    expect(allowed({ kind: 'agreement.challenge' }, profilePreset('Curator'), inputs)).toBe('human');
    expect(allowed({ kind: 'conviction.stake' }, profilePreset('Curator'), { ...inputs, fundingHnyWei: 1001n * 10n ** 18n })).toBe('human');
    expect(allowed({ kind: 'conviction.withdrawAll' }, profilePreset('Curator'), { ...inputs, dailyMovementBps: 2001 })).toBe('human');
  });
  it('permits collateral steps only as exact, pinned Participant proposal bundles', () => {
    const step = {kind:'agreement.stakeCollateral',amount:'10'};
    const evidence = {...inputs,approvalFor:'conviction.addSignalingProposal' as const,bundledWithAction:true,pinnedSpenderMatches:true,approvalAmount:10n,requiredCollateralAmount:10n,fundingHnyWei:0n};
    expect(allowed(step,profilePreset('Participant'),evidence)).toBe('confirm');
    for (const name of ['Observer','Voter','Curator'] as const) expect(allowed(step,profilePreset(name),evidence)).toBe('human');
    expect(allowed(step,profilePreset('Participant'),{...evidence,bundledWithAction:false})).toBe('human');
    expect(allowed(step,profilePreset('Participant'),{...evidence,pinnedSpenderMatches:false})).toBe('human');
    expect(allowed({...step,amount:'11'},profilePreset('Participant'),evidence)).toBe('human');
  });
  it('requires a no-op Decision script and a bundled exact approval', () => {
    const p = profilePreset('Participant');
    expect(allowed({ kind: 'decision.newVote', executionScript: '0x00000001' }, p, inputs)).toBe('confirm');
    expect(allowed({ kind: 'decision.newVote', executionScript: '0x1234' }, p, inputs)).toBe('human');
    expect(allowed({ kind: 'token.approve', amount: '10', funding: 'agreement.collateral' }, p, { ...inputs, approvalFor: 'agreement.challenge', bundledWithAction: true, pinnedSpenderMatches: true, approvalAmount: 10n, requiredCollateralAmount: 10n })).toBe('confirm');
  });
  it('refuses unbounded and standalone approvals', () => {
    const p = profilePreset('Participant');
    expect(allowed({ kind: 'token.approve' }, p, { ...inputs, approvalAmount: (1n << 256n) - 1n, pinnedSpenderMatches: true, approvalFor: 'agreement.challenge' })).toBe('human');
    expect(allowed({ kind: 'token.approve' }, p, inputs)).toBe('human');
  });
});
