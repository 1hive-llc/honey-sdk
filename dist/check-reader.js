import { decodeFunctionResult, encodeFunctionData, parseAbi } from 'viem';
import { simulateBlocks } from 'viem/actions';
import { agreementAbi, agreementResolutionAbi } from './abis/agreement.js';
import { convictionVotingAbi } from './abis/convictionVoting.js';
import { IDENTITY_BOND, identityApproveAndCallAbi, identityArbitratorAbi, identityManagerAbi, identityRegistryAbi, identityStakeAbi } from './identity-abis.js';
import { erc20Abi } from './abis/erc20.js';
import { disputableVotingAbi } from './abis/disputableVoting.js';
import { adapterAbi, blockhashRngAbi, classicAbi, coreAbi, readHiddenVotes, sortitionAbi } from './kleros-abis.js';
import { agreementChallengeStates } from './abis/agreement.js';
import { deploymentReader } from './deployments.js';
import { celesteDisputeManagerAbi } from './abis/celesteDisputeManager.js';
import { buildIntent } from './intents.js';
import { agreementCollateralPlan } from './agreement-collateral-plan.js';
const disputableInfoAbi = parseAbi(['function getDisputableInfo(address disputable) view returns (bool activated,uint256 currentCollateralRequirementId)']);
const agreementStakeBindingAbi = parseAbi(['function stakingFactory() view returns (address)', 'function getInstance(address) view returns (address)', 'function token() view returns (address)', 'function unlockedBalanceOf(address) view returns (uint256)', 'function getLock(address,address) view returns (uint256,uint256)']);
const registryTokenAbi = parseAbi(['function token() view returns (address)']);
const registryStakeAbi = parseAbi(['function totalStakedFor(address user) view returns (uint256)']);
const legacyClockAbi = parseAbi(['function getLastEnsuredTermId() view returns (uint64)']);
const identityEffectAbi = parseAbi(['function latestApplicationOf(address) view returns (uint256)', 'function activeMemberChallengeOf(address) view returns (uint256)', 'function applications(uint256) view returns (address account,address applicant,bytes32 evidenceHash,uint64 submittedAt,uint64 challengeDeadline,uint8 status,address challenger,address defender,uint64 responseDeadline,bytes32 challengeEvidenceHash,bytes32 responseEvidenceHash,uint256 disputeId)', 'function memberChallenges(uint256) view returns (address member,address challenger,address defender,bytes32 evidenceHash,bytes32 responseEvidenceHash,uint64 challengedAt,uint64 responseDeadline,uint8 status,uint256 disputeId)']);
export class CollateralShortfall extends Error {
    missing;
    token;
    constructor(missing, token) {
        super('Insufficient wallet balance for the Agreement deposit.');
        this.missing = missing;
        this.token = token;
    }
}
/** A single-RPC reader. Unsupported expected effects throw and cannot authorize signing. */
export function checkReader(client, deployment, prior = []) {
    const requirePublicRulings = async (core, group, blockNumber) => {
        const hidden = await readHiddenVotes(index => client.readContract({ address: core, abi: coreAbi, functionName: 'getAdditionalCourtParams', args: [group, index], blockNumber }), () => client.readContract({ address: core, abi: coreAbi, functionName: 'getTimesPerPeriod', args: [group], blockNumber }));
        if (hidden !== false)
            throw new Error('Keeper staking is unavailable. A drawn Keeper must be able to rule from this app to protect the amount held for the seat.');
    };
    return {
        ...deploymentReader(client),
        async latestBlock() { const b = await client.getBlock(); if (!b.hash || b.number === null)
            throw new Error('Block unavailable.'); return { number: b.number, hash: b.hash }; },
        getCode: (address, blockNumber) => client.getCode({ address, blockNumber }),
        async currentAgreementArbitrator(blockNumber) {
            const agreement = deployment.contracts.Agreement?.address;
            if (!agreement)
                throw new Error('Agreement is missing.');
            const id = await client.readContract({ address: agreement, abi: agreementAbi, functionName: 'getCurrentSettingId', blockNumber });
            return (await client.readContract({ address: agreement, abi: agreementResolutionAbi, functionName: 'getSetting', args: [id], blockNumber }))[0];
        },
        async agreementArbitrator(actionId, blockNumber) {
            const agreement = deployment.contracts.Agreement?.address;
            if (!agreement)
                throw new Error('Agreement is missing.');
            const action = await client.readContract({ address: agreement, abi: agreementAbi, functionName: 'getAction', args: [actionId], blockNumber });
            const setting = await client.readContract({ address: agreement, abi: agreementResolutionAbi, functionName: 'getSetting', args: [action[3]], blockNumber });
            return setting[0];
        },
        async agreementDispute(actionId, blockNumber) {
            const agreement = deployment.contracts.Agreement?.address;
            if (!agreement)
                throw new Error('Agreement is missing.');
            const action = await client.readContract({ address: agreement, abi: agreementAbi, functionName: 'getAction', args: [actionId], blockNumber });
            const challenge = await client.readContract({ address: agreement, abi: agreementAbi, functionName: 'getChallenge', args: [action[7]], blockNumber });
            if (challenge[0] !== actionId)
                throw new Error('Agreement challenge binding mismatch.');
            return challenge[8];
        },
        async keeperSortition(blockNumber) {
            const core = deployment.contracts.KeeperCore?.address;
            if (!core)
                throw new Error('Keeper Core is missing.');
            const module = await client.readContract({ address: core, abi: coreAbi, functionName: 'sortitionModule', blockNumber });
            const bound = await client.readContract({ address: module, abi: sortitionAbi, functionName: 'core', blockNumber });
            if (bound.toLowerCase() !== core.toLowerCase())
                throw new Error('Keeper module binding mismatch.');
            return module;
        },
        async casePeriod(coreId, blockNumber) {
            const core = deployment.contracts.KeeperCore?.address;
            if (!core)
                throw new Error('Keeper Core is missing.');
            const dispute = await client.readContract({ address: core, abi: coreAbi, functionName: 'disputes', args: [coreId], blockNumber });
            if (!deployment.agreementArbitrators.some(a => a.toLowerCase() === dispute[1].toLowerCase()))
                throw new Error('Disputes arbitrator mismatch.');
            return dispute[2];
        },
        sortitionRng: (sortition, blockNumber) => client.readContract({ address: sortition, abi: sortitionAbi, functionName: 'rng', blockNumber }),
        rngConsumer: (rng, blockNumber) => client.readContract({ address: rng, abi: blockhashRngAbi, functionName: 'consumer', blockNumber }),
        async juryDrawState({ sortition, rng, core, coreId }, blockNumber) {
            const read = (functionName) => client.readContract({ address: sortition, abi: sortitionAbi, functionName, blockNumber });
            const [header, phase, lastPhaseChange, minStakingTime, disputesWithoutJurors, randomnessReady, randomnessReadyAt] = await Promise.all([
                client.getBlock({ blockNumber }), read('phase'), read('lastPhaseChange'), read('minStakingTime'), read('disputesWithoutJurors'),
                client.readContract({ address: rng, abi: blockhashRngAbi, functionName: 'isRandomnessReady', blockNumber }),
                client.readContract({ address: rng, abi: blockhashRngAbi, functionName: 'getRandomnessReadyTimestamp', blockNumber })
            ]);
            if (header.number !== blockNumber)
                throw new Error('Jury draw block is unavailable.');
            const court = { timestamp: header.timestamp, phase, lastPhaseChange, minStakingTime, disputesWithoutJurors, randomnessReady, randomnessReadyAt };
            if (coreId === undefined)
                return { court };
            const [dispute, rounds, paused, pauseGraceEnd] = await Promise.all([
                client.readContract({ address: core, abi: coreAbi, functionName: 'disputes', args: [coreId], blockNumber }),
                client.readContract({ address: core, abi: coreAbi, functionName: 'getNumberOfRounds', args: [coreId], blockNumber }),
                client.readContract({ address: core, abi: coreAbi, functionName: 'arbitrationPaused', blockNumber }),
                client.readContract({ address: core, abi: coreAbi, functionName: 'arbitrationPauseGracePeriodEnd', blockNumber })
            ]);
            if (rounds === 0n)
                throw new Error('Keeper case has no round.');
            const round = await client.readContract({ address: core, abi: coreAbi, functionName: 'getRoundInfo', args: [coreId, rounds - 1n], blockNumber });
            // The round's own court parameters, as passPeriod reads them (not the court's latest).
            const params = await client.readContract({ address: core, abi: coreAbi, functionName: 'getAdditionalCourtParams', args: [dispute[0], round.courtParamsIndex], blockNumber });
            return { court, case: { paused, pauseGraceEnd, period: dispute[2], currentRound: rounds - 1n, drawn: BigInt(round.drawnJurors.length), nbVotes: round.nbVotes,
                    lastPeriodChange: dispute[4], evidenceTime: params.timesPerPeriod[0], hiddenVotes: params.hiddenVotes } };
        },
        async checkHoneyCase(actionId, coreId, blockNumber) {
            const agreement = deployment.contracts.Agreement?.address, conviction = deployment.contracts.ConvictionVoting?.address, core = deployment.contracts.KeeperCore?.address, honey = deployment.contracts.Honey?.address;
            if (!agreement || !conviction || !core || !honey)
                throw new Error('Keeper case deployment is incomplete.');
            const fail = () => { throw new Error('Keeper case is not the mapped Honey dispute.'); };
            const eq = (a, b) => a.toLowerCase() === b.toLowerCase();
            const [linkedApp, linkedId, , setting, submitter, closed, , challengeId, active] = await client.readContract({ address: agreement, abi: agreementAbi, functionName: 'getAction', args: [actionId], blockNumber });
            if (!eq(linkedApp, conviction) || !challengeId || /^0x0{40}$/i.test(submitter) || closed || !active)
                fail();
            const [proposal, [adapter], challenge] = await Promise.all([
                client.readContract({ address: conviction, abi: convictionVotingAbi, functionName: 'getProposal', args: [linkedId], blockNumber }),
                client.readContract({ address: agreement, abi: agreementResolutionAbi, functionName: 'getSetting', args: [setting], blockNumber }),
                client.readContract({ address: agreement, abi: agreementAbi, functionName: 'getChallenge', args: [challengeId], blockNumber })
            ]);
            if (proposal[6] !== actionId || !deployment.agreementArbitrators.some(a => eq(a, adapter)) || challenge[0] !== actionId || agreementChallengeStates[challenge[5]] !== 'Disputed')
                fail();
            const localId = challenge[8];
            const [adapterCore, adapterAgreement, adapterHoney, mapped, back] = await Promise.all([
                client.readContract({ address: adapter, abi: adapterAbi, functionName: 'core', blockNumber }),
                client.readContract({ address: adapter, abi: adapterAbi, functionName: 'agreement', blockNumber }),
                client.readContract({ address: adapter, abi: adapterAbi, functionName: 'honey', blockNumber }),
                client.readContract({ address: adapter, abi: adapterAbi, functionName: 'disputes', args: [localId], blockNumber }),
                client.readContract({ address: adapter, abi: adapterAbi, functionName: 'agreementDisputeByCore', args: [coreId], blockNumber })
            ]);
            if (!eq(adapterCore, core) || !eq(adapterAgreement, agreement) || !eq(adapterHoney, honey) || !mapped[2] || mapped[3] || mapped[0] !== coreId || back !== localId)
                fail();
            const [dispute, rounds, coreHoney] = await Promise.all([
                client.readContract({ address: core, abi: coreAbi, functionName: 'disputes', args: [coreId], blockNumber }),
                client.readContract({ address: core, abi: coreAbi, functionName: 'getNumberOfRounds', args: [coreId], blockNumber }),
                client.readContract({ address: core, abi: coreAbi, functionName: 'pinakion', blockNumber })
            ]);
            if (!eq(dispute[1], adapter) || dispute[3] || rounds !== 1n || !eq(coreHoney, honey))
                fail();
        },
        async checkBallotBinding(coreId, roundId, blockNumber) {
            const core = deployment.contracts.KeeperCore?.address, kit = deployment.contracts.DisputeKit?.address;
            if (!core || !kit)
                throw new Error('Keeper ballot deployment is incomplete.');
            const rounds = await client.readContract({ address: core, abi: coreAbi, functionName: 'getNumberOfRounds', args: [coreId], blockNumber });
            if (rounds === 0n || rounds - 1n !== roundId)
                throw new Error('Keeper round changed.');
            const round = await client.readContract({ address: core, abi: coreAbi, functionName: 'getRoundInfo', args: [coreId, rounds - 1n], blockNumber });
            const [actualKit, dispute] = await Promise.all([
                client.readContract({ address: core, abi: coreAbi, functionName: 'disputeKits', args: [round.disputeKitID], blockNumber }),
                client.readContract({ address: core, abi: coreAbi, functionName: 'disputes', args: [coreId], blockNumber })
            ]);
            if (actualKit.toLowerCase() !== kit.toLowerCase())
                throw new Error('Keeper ballot contract mismatch.');
            const mode = await client.readContract({ address: core, abi: coreAbi, functionName: 'getAdditionalCourtParams',
                args: [dispute[0], round.courtParamsIndex], blockNumber });
            if (mode.hiddenVotes !== false)
                throw new Error('This app can only cast public Keeper rulings.');
        },
        async checkAgreementStakeBinding(blockNumber) {
            const agreement = deployment.contracts.Agreement?.address, staking = deployment.contracts.AgreementStaking?.address, token = deployment.contracts.Honey?.address;
            if (!agreement || !staking || !token)
                throw new Error('Agreement staking deployment is incomplete.');
            const factory = await client.readContract({ address: agreement, abi: agreementStakeBindingAbi, functionName: 'stakingFactory', blockNumber });
            if (deployment.agreementStakingFactory && factory.toLowerCase() !== deployment.agreementStakingFactory.toLowerCase())
                throw new Error('Agreement staking factory mismatch.');
            const [instance, actualToken] = await Promise.all([client.readContract({ address: factory, abi: agreementStakeBindingAbi, functionName: 'getInstance', args: [token], blockNumber }), client.readContract({ address: staking, abi: agreementStakeBindingAbi, functionName: 'token', blockNumber })]);
            if (instance.toLowerCase() !== staking.toLowerCase() || actualToken.toLowerCase() !== token.toLowerCase())
                throw new Error('Agreement staking binding mismatch.');
        },
        async proposalSequence(intent, sender, blockNumber) {
            if (!['conviction.addProposal', 'conviction.addSignalingProposal', 'decision.newVote'].includes(intent.kind))
                throw new Error('A supported proposal or Decision is required.');
            const agreement = deployment.contracts.Agreement?.address, staking = deployment.contracts.AgreementStaking?.address, token = deployment.contracts.Honey?.address;
            if (!agreement || !staking || !token || !deployment.agreementStakingFactory || !this.checkAgreementStakeBinding)
                throw new Error('Agreement staking binding is missing.');
            await this.checkAgreementStakeBinding(blockNumber);
            const [setting, signer, unlocked, lock, allowance, balance, collateral] = await Promise.all([
                client.readContract({ address: agreement, abi: agreementAbi, functionName: 'getCurrentSettingId', blockNumber }),
                client.readContract({ address: agreement, abi: agreementAbi, functionName: 'getSigner', args: [sender], blockNumber }),
                client.readContract({ address: staking, abi: agreementStakeBindingAbi, functionName: 'unlockedBalanceOf', args: [sender], blockNumber }),
                client.readContract({ address: staking, abi: agreementStakeBindingAbi, functionName: 'getLock', args: [sender, agreement], blockNumber }),
                client.readContract({ address: token, abi: erc20Abi, functionName: 'allowance', args: [sender, staking], blockNumber }),
                client.readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [sender], blockNumber }),
                this.requiredApproval(intent, sender, agreement, blockNumber)
            ]);
            const plan = agreementCollateralPlan({ required: collateral.required, unlocked, locked: lock[0], managerAllowance: lock[1], tokenAllowance: allowance });
            if (balance < plan.stake)
                throw new CollateralShortfall(plan.stake - balance, token);
            const steps = [];
            if (signer[1])
                steps.push({ kind: 'agreement.sign', settingId: String(setting) });
            if (plan.clearApproval)
                steps.push({ kind: 'token.approve', funding: 'agreement.staking', amount: '0' });
            const combined = deployment.label === 'test-dao' && plan.approve > 0n;
            if (plan.approve && !combined)
                steps.push({ kind: 'token.approve', funding: 'agreement.staking', amount: String(plan.approve) });
            if (plan.stake)
                steps.push({ kind: combined ? 'agreement.approveAndStake' : 'agreement.stakeCollateral', amount: String(plan.stake) });
            if (plan.manager)
                steps.push({ kind: plan.managerAction === 'allowManager' ? 'agreement.allowCollateralManager' : 'agreement.increaseCollateralAllowance', amount: String(plan.manager) });
            steps.push(intent);
            const simulatePlan = async (intents) => {
                const encoded = intents.map(step => {
                    const built = buildIntent(step, { collateral: agreement, agreementStake: staking });
                    const target = deployment.contracts[built.contract]?.address;
                    if (!target)
                        throw new Error('Collateral sequence target is not pinned.');
                    return { intent: step, to: target, data: built.data };
                });
                const result = (await simulateBlocks(client, { blockNumber, blocks: [{ calls: encoded.map(step => ({ account: sender, to: step.to, data: step.data })) }] }))[0]?.calls;
                return { encoded, result };
            };
            let { encoded, result } = await simulatePlan(steps);
            const deposit = steps.findIndex(step => step.kind === 'agreement.approveAndStake');
            if (deposit >= 0 && result?.[deposit] && (result[deposit].status !== 'success' || result[deposit].data !== '0x' + '0'.repeat(63) + '1')) {
                // Other test deployments may use an ERC-20 or staking contract without the callback.
                steps.splice(deposit, 1, { kind: 'token.approve', funding: 'agreement.staking', amount: String(plan.stake) }, { kind: 'agreement.stakeCollateral', amount: String(plan.stake) });
                ({ encoded, result } = await simulatePlan(steps));
            }
            if (!result || result.length !== encoded.length)
                throw new Error('Incomplete Agreement collateral simulation.');
            const failed = result.findIndex(call => call.status !== 'success');
            if (failed >= 0)
                throw new Error('Agreement collateral simulation failed at ' + encoded[failed].intent.kind + '.');
            return { steps: encoded.map((step, i) => ({ ...step, gas: result[i].gasUsed })), collateral: collateral.required, reused: collateral.required > 0n && unlocked >= collateral.required };
        },
        async checkIdentityBindings(blockNumber) {
            const registry = deployment.contracts.IdentityRegistry?.address, stake = deployment.contracts.IdentityStakeRegistry?.address, arbitrator = deployment.contracts.IdentityArbitrator?.address, token = deployment.contracts.Honey?.address;
            if (!registry || !stake || !arbitrator || !token)
                throw new Error('Identity deployment is incomplete.');
            const [actualStake, actualArbitrator, stakeToken, feeToken] = await Promise.all([
                client.readContract({ address: registry, abi: identityRegistryAbi, functionName: 'stakeRegistry', blockNumber }),
                client.readContract({ address: registry, abi: identityRegistryAbi, functionName: 'arbitrator', blockNumber }),
                client.readContract({ address: stake, abi: identityStakeAbi, functionName: 'stakeToken', blockNumber }),
                client.readContract({ address: arbitrator, abi: identityArbitratorAbi, functionName: 'feeToken', blockNumber })
            ]);
            if (actualStake.toLowerCase() !== stake.toLowerCase() || actualArbitrator.toLowerCase() !== arbitrator.toLowerCase() || stakeToken.toLowerCase() !== token.toLowerCase() || feeToken.toLowerCase() !== token.toLowerCase())
                throw new Error('Identity deployment binding mismatch.');
        },
        async identityManagerAllowance(sender, blockNumber) {
            const registry = deployment.contracts.IdentityRegistry?.address, stake = deployment.contracts.IdentityStakeRegistry?.address;
            if (!registry || !stake)
                throw new Error('Identity deployment is incomplete.');
            const [manager, allowance, bond] = await Promise.all([
                client.readContract({ address: stake, abi: identityManagerAbi, functionName: 'contextManager', args: [IDENTITY_BOND], blockNumber }),
                client.readContract({ address: stake, abi: identityManagerAbi, functionName: 'managerAllowance', args: [sender, IDENTITY_BOND, registry], blockNumber }),
                client.readContract({ address: registry, abi: identityManagerAbi, functionName: 'applicationBond', blockNumber })
            ]);
            if (manager.toLowerCase() !== registry.toLowerCase())
                throw new Error('Identity bond manager mismatch.');
            return { manager, allowance, bond };
        },
        async checkKeeperIncrease(sender, court, target, blockNumber) {
            const core = deployment.contracts.KeeperCore?.address;
            if (!core || court <= 0n || court >= 2n ** 96n)
                throw new Error('Keeper group is unavailable.');
            const module = await this.keeperSortition(blockNumber);
            const [, , stake] = await client.readContract({ address: module, abi: sortitionAbi, functionName: 'getJurorBalance', args: [sender, court], blockNumber });
            if (target > stake)
                await requirePublicRulings(core, court, blockNumber);
        },
        async checkKeeperQueue(module, iterations, blockNumber) {
            const [first, last] = await Promise.all([
                client.readContract({ address: module, abi: sortitionAbi, functionName: 'delayedStakeReadIndex', blockNumber }),
                client.readContract({ address: module, abi: sortitionAbi, functionName: 'delayedStakeWriteIndex', blockNumber })
            ]);
            const end = first + iterations - 1n < last ? first + iterations - 1n : last;
            const core = deployment.contracts.KeeperCore?.address;
            if (!core)
                throw new Error('Keeper Core is missing.');
            const lowerBounds = new Map();
            const checked = new Set();
            for (let index = first; index <= end; index++) {
                const [account, group, target] = await client.readContract({ address: module, abi: sortitionAbi, functionName: 'delayedStakes',
                    args: [index], blockNumber });
                const key = `${account}:${group}`;
                const earlier = lowerBounds.get(key);
                const current = earlier ?? (await client.readContract({ address: module, abi: sortitionAbi, functionName: 'getJurorBalance',
                    args: [account, group], blockNumber }))[2];
                // An earlier queued reduction may make a later target an increase.
                if (target > current && !checked.has(group)) {
                    await requirePublicRulings(core, group, blockNumber);
                    checked.add(group);
                }
                lowerBounds.set(key, current < target ? current : target);
            }
        },
        async requiredApproval(intent, sender, spender, blockNumber) {
            const details = intent.kind === 'legacyKeeper.appeal' || intent.kind === 'legacyKeeper.confirmAppeal' ? await client.readContract({ address: spender, abi: celesteDisputeManagerAbi, functionName: 'getNextRoundDetails', args: [BigInt(intent.disputeId), BigInt(intent.roundId)], blockNumber }) : undefined;
            const token = details ? details[3] : intent.kind === 'legacyKeeper.stake' ? deployment.tokens?.HNY : intent.kind === 'swap.exactInput' || intent.kind === 'swap.exactOutput' ? intent.path[0] : deployment.contracts.Honey?.address;
            if (!token)
                throw new Error('Approval token is missing.');
            if (intent.kind === 'legacyKeeper.stake' && (await client.readContract({ address: spender, abi: registryTokenAbi, functionName: 'token', blockNumber })).toLowerCase() !== token.toLowerCase())
                throw new Error('Keeper stake token binding mismatch.');
            const allowance = await client.readContract({ address: token, abi: erc20Abi, functionName: 'allowance', args: [sender, spender], blockNumber });
            let required;
            if (intent.kind === 'legacyKeeper.stake')
                required = BigInt(intent.amount);
            else if (intent.kind === 'legacyKeeper.appeal' || intent.kind === 'legacyKeeper.confirmAppeal') {
                if (!details)
                    throw new Error('Appeal deposit is unavailable.');
                required = intent.kind === 'legacyKeeper.appeal' ? details[6] : details[7];
            }
            else if (intent.kind === 'swap.exactInput')
                required = BigInt(intent.amount);
            else if (intent.kind === 'swap.exactOutput')
                required = BigInt(intent.limit);
            else if (intent.kind === 'conviction.stake' || intent.kind === 'identity.deposit')
                required = BigInt(intent.amount);
            else if (intent.kind === 'identity.depositAndApply') {
                const registry = deployment.contracts.IdentityRegistry?.address;
                if (!registry || spender.toLowerCase() !== registry.toLowerCase())
                    throw new Error('Identity registry binding mismatch.');
                required = await client.readContract({ address: registry, abi: identityManagerAbi, functionName: 'applicationBond', blockNumber });
            }
            else if (intent.kind === 'conviction.stakeAll')
                required = await client.readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [sender], blockNumber });
            else if (intent.kind === 'keeper.stake') {
                const core = deployment.contracts.KeeperCore?.address;
                if (!core)
                    throw new Error('Keeper Core is missing.');
                const court = BigInt(intent.courtId);
                if (court >= 2n ** 96n)
                    throw new Error('Invalid Keeper group.');
                const module = await client.readContract({ address: core, abi: coreAbi, functionName: 'sortitionModule', blockNumber });
                const balances = await client.readContract({ address: module, abi: sortitionAbi, functionName: 'getJurorBalance', args: [sender, court], blockNumber });
                const target = BigInt(intent.target);
                required = target > balances[2] ? target - balances[2] : 0n;
            }
            else if (intent.kind === 'agreement.challenge') {
                const agreement = deployment.contracts.Agreement?.address;
                if (!agreement)
                    throw new Error('Agreement is missing.');
                const action = await client.readContract({ address: agreement, abi: agreementAbi, functionName: 'getAction', args: [BigInt(intent.actionId)], blockNumber });
                const requirement = await client.readContract({ address: agreement, abi: agreementAbi, functionName: 'getCollateralRequirement', args: [action[0], action[2]], blockNumber });
                const setting = await client.readContract({ address: agreement, abi: agreementResolutionAbi, functionName: 'getSetting', args: [action[3]], blockNumber });
                if (!deployment.agreementArbitrators.some(a => a.toLowerCase() === setting[0].toLowerCase()) || requirement[0].toLowerCase() !== token.toLowerCase())
                    throw new Error('Agreement collateral binding mismatch.');
                const fees = await client.readContract({ address: setting[0], abi: adapterAbi, functionName: 'getDisputeFees', blockNumber });
                if (fees[0].toLowerCase() !== setting[0].toLowerCase() || fees[1].toLowerCase() !== token.toLowerCase())
                    throw new Error('Agreement fee binding mismatch.');
                required = requirement[3] + fees[2];
            }
            else if (intent.kind === 'agreement.dispute') {
                const agreement = deployment.contracts.Agreement?.address;
                if (!agreement)
                    throw new Error('Agreement is missing.');
                const action = await client.readContract({ address: agreement, abi: agreementAbi, functionName: 'getAction', args: [BigInt(intent.actionId)], blockNumber });
                const setting = await client.readContract({ address: agreement, abi: agreementResolutionAbi, functionName: 'getSetting', args: [action[3]], blockNumber });
                if (!deployment.agreementArbitrators.some(a => a.toLowerCase() === setting[0].toLowerCase()))
                    throw new Error('Agreement arbitrator mismatch.');
                const fees = await client.readContract({ address: setting[0], abi: adapterAbi, functionName: 'getDisputeFees', blockNumber });
                if (fees[0].toLowerCase() !== setting[0].toLowerCase() || fees[1].toLowerCase() !== token.toLowerCase())
                    throw new Error('Agreement fee binding mismatch.');
                required = fees[2];
            }
            else if (intent.kind === 'decision.newVote' || (intent.kind === 'conviction.addProposal' || intent.kind === 'conviction.addSignalingProposal')) {
                const agreement = deployment.contracts.Agreement?.address;
                const app = deployment.contracts[intent.kind === 'decision.newVote' ? 'DecisionVoting' : 'ConvictionVoting']?.address;
                if (!agreement || !app)
                    throw new Error('Agreement app binding is missing.');
                const info = await client.readContract({ address: agreement, abi: disputableInfoAbi, functionName: 'getDisputableInfo', args: [app], blockNumber });
                if (!info[0])
                    throw new Error('Disputable app is not active.');
                const requirement = await client.readContract({ address: agreement, abi: agreementAbi, functionName: 'getCollateralRequirement', args: [app, info[1]], blockNumber });
                if (requirement[0].toLowerCase() !== token.toLowerCase())
                    throw new Error('Agreement collateral token mismatch.');
                required = requirement[2];
            }
            else
                throw new Error('Approval funding action is not supported.');
            return { required, allowance, token };
        },
        async simulate(tx, blockNumber, intent, funding) {
            const current = { account: tx.from, to: tx.to, data: tx.data, value: tx.value };
            let call, gas;
            if (prior.length) {
                const result = (await simulateBlocks(client, { blockNumber, blocks: [{ calls: [...prior, current] }] }))[0]?.calls;
                if (!result || result.length !== prior.length + 1 || result.some(item => item.status !== 'success'))
                    throw Error('Funded action simulation failed.');
                call = result[prior.length];
                gas = call.gasUsed;
            }
            else {
                [call, gas] = await Promise.all([client.call({ ...current, blockNumber }), client.estimateGas({ ...current, blockNumber })]);
            }
            if ((intent.kind === 'token.approve' || intent.kind === 'token.swapApproval' || intent.kind === 'token.legacyApproval') && (!call.data || !decodeFunctionResult({ abi: erc20Abi, functionName: 'approve', data: call.data })))
                throw new Error('Token approval returned false.');
            if (intent.kind === 'identity.approveAndApply' && (!call.data || !decodeFunctionResult({ abi: identityApproveAndCallAbi, functionName: 'approveAndCall', data: call.data })))
                throw new Error('Token approval callback returned false.');
            if (intent.kind === 'keeper.ballot') {
                const reads = intent.voteIds.map(id => ({ to: tx.to, data: encodeFunctionData({ abi: classicAbi, functionName: 'getVoteInfo', args: [BigInt(intent.disputeId), BigInt(intent.roundId), BigInt(id)] }) }));
                const calls = [...reads, { account: tx.from, to: tx.to, data: tx.data, value: tx.value }, ...reads];
                const result = (await simulateBlocks(client, { blockNumber, blocks: [{ calls }] }))[0]?.calls;
                if (!result || result.length !== calls.length || result.some(call => call.status !== 'success'))
                    throw new Error('Keeper ballot effects could not be checked.');
                for (let i = 0; i < reads.length; i++) {
                    const before = decodeFunctionResult({ abi: classicAbi, functionName: 'getVoteInfo', data: result[i].data });
                    const after = decodeFunctionResult({ abi: classicAbi, functionName: 'getVoteInfo', data: result[reads.length + 1 + i].data });
                    if (before[3] || !after[3] || after[0].toLowerCase() !== tx.from.toLowerCase() || after[2] !== BigInt(intent.choice))
                        throw new Error('Keeper ballot expected effect mismatch.');
                }
                return { success: true, gas, effects: { before: 0n, after: 1n } };
            }
            let read;
            let expected;
            if (intent.kind === 'conviction.stake' || intent.kind === 'conviction.stakeAll' || intent.kind === 'conviction.withdraw' || intent.kind === 'conviction.withdrawAll') {
                read = { to: tx.to, data: encodeFunctionData({ abi: convictionVotingAbi, functionName: 'getProposalVoterStake', args: [BigInt(intent.proposalId), tx.from] }), decode: bytes => decodeFunctionResult({ abi: convictionVotingAbi, functionName: 'getProposalVoterStake', data: bytes }) };
                if (intent.kind === 'conviction.stakeAll') {
                    const token = deployment.contracts.Honey?.address;
                    if (!token)
                        throw new Error('Stake token is missing.');
                    expected = await client.readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [tx.from], blockNumber });
                }
            }
            else if (intent.kind === 'decision.vote' || intent.kind === 'decision.voteRepresentative') {
                const voter = intent.kind === 'decision.vote' ? tx.from : intent.principal;
                read = { to: tx.to, data: encodeFunctionData({ abi: disputableVotingAbi, functionName: 'getCastVote', args: [BigInt(intent.voteId), voter] }), decode: bytes => BigInt(decodeFunctionResult({ abi: disputableVotingAbi, functionName: 'getCastVote', data: bytes })[0]) };
            }
            else if (intent.kind === 'decision.execute') {
                read = { to: tx.to, data: encodeFunctionData({ abi: disputableVotingAbi, functionName: 'getVote', args: [BigInt(intent.voteId)] }), decode: bytes => BigInt(decodeFunctionResult({ abi: disputableVotingAbi, functionName: 'getVote', data: bytes })[5]) };
            }
            else if (intent.kind === 'conviction.execute' || intent.kind === 'conviction.cancel') {
                read = { to: tx.to, data: encodeFunctionData({ abi: convictionVotingAbi, functionName: 'getProposal', args: [BigInt(intent.proposalId)] }), decode: bytes => BigInt(decodeFunctionResult({ abi: convictionVotingAbi, functionName: 'getProposal', data: bytes })[7]) };
            }
            else if (intent.kind === 'agreement.retrieve') {
                read = { to: tx.to, data: encodeFunctionData({ abi: agreementStakeBindingAbi, functionName: 'unlockedBalanceOf', args: [tx.from] }), decode: bytes => decodeFunctionResult({ abi: agreementStakeBindingAbi, functionName: 'unlockedBalanceOf', data: bytes }) };
            }
            else if (intent.kind === 'legacyKeeper.stake' || intent.kind === 'legacyKeeper.unstake') {
                read = { to: tx.to, data: encodeFunctionData({ abi: registryStakeAbi, functionName: 'totalStakedFor', args: [intent.kind === 'legacyKeeper.stake' ? intent.keeper : tx.from] }), decode: bytes => decodeFunctionResult({ abi: registryStakeAbi, functionName: 'totalStakedFor', data: bytes }) };
            }
            else if (intent.kind === 'legacyKeeper.advanceClock') {
                read = { to: tx.to, data: encodeFunctionData({ abi: legacyClockAbi, functionName: 'getLastEnsuredTermId' }), decode: bytes => decodeFunctionResult({ abi: legacyClockAbi, functionName: 'getLastEnsuredTermId', data: bytes }) };
            }
            else if (intent.kind === 'keeper.stake') {
                const module = await this.keeperSortition(blockNumber);
                const phase = await client.readContract({ address: module, abi: sortitionAbi, functionName: 'phase', blockNumber });
                if (phase === 0) {
                    read = { to: module, data: encodeFunctionData({ abi: sortitionAbi, functionName: 'getJurorBalance', args: [tx.from, BigInt(intent.courtId)] }), decode: bytes => decodeFunctionResult({ abi: sortitionAbi, functionName: 'getJurorBalance', data: bytes })[2] };
                    expected = BigInt(intent.target);
                }
                else {
                    read = { to: module, data: encodeFunctionData({ abi: sortitionAbi, functionName: 'delayedStakeWriteIndex' }), decode: bytes => decodeFunctionResult({ abi: sortitionAbi, functionName: 'delayedStakeWriteIndex', data: bytes }) };
                    expected = -1n;
                }
            }
            else if (intent.kind === 'keeper.collect') {
                const module = await this.keeperSortition(blockNumber);
                read = { to: module, data: encodeFunctionData({ abi: sortitionAbi, functionName: 'getJurorLeftoverPNK', args: [intent.account] }), decode: bytes => decodeFunctionResult({ abi: sortitionAbi, functionName: 'getJurorLeftoverPNK', data: bytes }) };
            }
            else if (intent.kind === 'keeper.applyQueued') {
                const module = await this.keeperSortition(blockNumber);
                read = { to: module, data: encodeFunctionData({ abi: sortitionAbi, functionName: 'delayedStakeReadIndex' }), decode: bytes => decodeFunctionResult({ abi: sortitionAbi, functionName: 'delayedStakeReadIndex', data: bytes }) };
            }
            else if (intent.kind === 'court.passPhase') {
                read = { to: tx.to, data: encodeFunctionData({ abi: sortitionAbi, functionName: 'phase' }), decode: bytes => BigInt(decodeFunctionResult({ abi: sortitionAbi, functionName: 'phase', data: bytes })) };
            }
            else if (intent.kind === 'case.draw') {
                const rounds = await client.readContract({ address: tx.to, abi: coreAbi, functionName: 'getNumberOfRounds', args: [BigInt(intent.coreId)], blockNumber });
                if (rounds === 0n)
                    throw new Error('Keeper case has no round.');
                read = { to: tx.to, data: encodeFunctionData({ abi: coreAbi, functionName: 'getRoundInfo', args: [BigInt(intent.coreId), rounds - 1n] }), decode: bytes => BigInt(decodeFunctionResult({ abi: coreAbi, functionName: 'getRoundInfo', data: bytes }).drawnJurors.length) };
            }
            else if (intent.kind === 'case.startVoting') {
                read = { to: tx.to, data: encodeFunctionData({ abi: coreAbi, functionName: 'disputes', args: [BigInt(intent.coreId)] }), decode: bytes => BigInt(decodeFunctionResult({ abi: coreAbi, functionName: 'disputes', data: bytes })[2]) };
            }
            else if (intent.kind === 'case.openAppeal' || intent.kind === 'case.closeAppeal') {
                read = { to: tx.to, data: encodeFunctionData({ abi: coreAbi, functionName: 'disputes', args: [BigInt(intent.coreId)] }), decode: bytes => BigInt(decodeFunctionResult({ abi: coreAbi, functionName: 'disputes', data: bytes })[2]) };
            }
            else if (intent.kind === 'case.deliverRuling') {
                read = { to: tx.to, data: encodeFunctionData({ abi: coreAbi, functionName: 'disputes', args: [BigInt(intent.coreId)] }), decode: bytes => decodeFunctionResult({ abi: coreAbi, functionName: 'disputes', data: bytes })[3] ? 1n : 0n };
            }
            else if (intent.kind === 'case.settleRewards') {
                read = { to: tx.to, data: encodeFunctionData({ abi: coreAbi, functionName: 'getRoundInfo', args: [BigInt(intent.coreId), BigInt(intent.round)] }), decode: bytes => decodeFunctionResult({ abi: coreAbi, functionName: 'getRoundInfo', data: bytes }).repartitions };
            }
            else if (intent.kind === 'agreement.sign') {
                read = { to: tx.to, data: encodeFunctionData({ abi: agreementAbi, functionName: 'getSigner', args: [tx.from] }), decode: bytes => decodeFunctionResult({ abi: agreementAbi, functionName: 'getSigner', data: bytes })[0] };
            }
            else if (intent.kind === 'agreement.close') {
                read = { to: tx.to, data: encodeFunctionData({ abi: agreementAbi, functionName: 'getAction', args: [BigInt(intent.actionId)] }), decode: bytes => decodeFunctionResult({ abi: agreementAbi, functionName: 'getAction', data: bytes })[5] ? 1n : 0n };
            }
            else if (intent.kind === 'agreement.dispute' || intent.kind === 'agreement.settle' || intent.kind === 'agreement.resolve') {
                const action = await client.readContract({ address: tx.to, abi: agreementAbi, functionName: 'getAction', args: [BigInt(intent.actionId)], blockNumber });
                read = { to: tx.to, data: encodeFunctionData({ abi: agreementAbi, functionName: 'getChallenge', args: [action[7]] }), decode: bytes => BigInt(decodeFunctionResult({ abi: agreementAbi, functionName: 'getChallenge', data: bytes })[5]) };
            }
            else if (intent.kind === 'swap.exactInput' || intent.kind === 'swap.exactOutput') {
                read = { to: intent.path[intent.path.length - 1], data: encodeFunctionData({ abi: erc20Abi, functionName: 'balanceOf', args: [intent.recipient] }), decode: bytes => decodeFunctionResult({ abi: erc20Abi, functionName: 'balanceOf', data: bytes }) };
            }
            else if (intent.kind === 'identity.fundFee') {
                const arbitrator = deployment.contracts.IdentityArbitrator?.address;
                if (!arbitrator)
                    throw new Error('Identity fee destination is missing.');
                const [fee, balance] = await Promise.all([
                    client.readContract({ address: arbitrator, abi: identityArbitratorAbi, functionName: 'arbitrationCost', blockNumber }),
                    client.readContract({ address: tx.to, abi: erc20Abi, functionName: 'balanceOf', args: [arbitrator], blockNumber })
                ]);
                if (fee <= balance || BigInt(intent.amount) !== fee - balance)
                    throw new Error('Identity fee funding amount mismatch.');
                read = { to: tx.to, data: encodeFunctionData({ abi: erc20Abi, functionName: 'balanceOf', args: [arbitrator] }), decode: bytes => decodeFunctionResult({ abi: erc20Abi, functionName: 'balanceOf', data: bytes }) };
            }
            else if (intent.kind === 'identity.deposit') {
                read = { to: tx.to, data: encodeFunctionData({ abi: identityStakeAbi, functionName: 'withdrawableBalanceOf', args: [tx.from] }), decode: bytes => decodeFunctionResult({ abi: identityStakeAbi, functionName: 'withdrawableBalanceOf', data: bytes }) };
            }
            else if (intent.kind === 'identity.approveManager') {
                const registry = deployment.contracts.IdentityRegistry?.address;
                if (!registry)
                    throw new Error('Identity bond manager is missing.');
                read = { to: tx.to, data: encodeFunctionData({ abi: identityManagerAbi, functionName: 'managerAllowance', args: [tx.from, IDENTITY_BOND, registry] }), decode: bytes => decodeFunctionResult({ abi: identityManagerAbi, functionName: 'managerAllowance', data: bytes }) };
            }
            else if (intent.kind === 'identity.apply' || intent.kind === 'identity.depositAndApply') {
                read = { to: tx.to, data: encodeFunctionData({ abi: identityEffectAbi, functionName: 'latestApplicationOf', args: [tx.from] }), decode: bytes => decodeFunctionResult({ abi: identityEffectAbi, functionName: 'latestApplicationOf', data: bytes }) };
            }
            else if (intent.kind === 'identity.approveAndApply') {
                const registry = deployment.contracts.IdentityRegistry?.address;
                if (!registry)
                    throw new Error('Identity bond manager is missing.');
                read = { to: registry, data: encodeFunctionData({ abi: identityEffectAbi, functionName: 'latestApplicationOf', args: [tx.from] }), decode: bytes => decodeFunctionResult({ abi: identityEffectAbi, functionName: 'latestApplicationOf', data: bytes }) };
            }
            else if (intent.kind === 'identity.finalize' || intent.kind === 'identity.challengeApplication' || intent.kind === 'identity.defaultApplication' || intent.kind === 'identity.resolveApplication') {
                read = { to: tx.to, data: encodeFunctionData({ abi: identityEffectAbi, functionName: 'applications', args: [BigInt(intent.id)] }), decode: bytes => BigInt(decodeFunctionResult({ abi: identityEffectAbi, functionName: 'applications', data: bytes })[5]) };
            }
            else if (intent.kind === 'identity.defendApplication') {
                read = { to: tx.to, data: encodeFunctionData({ abi: identityEffectAbi, functionName: 'applications', args: [BigInt(intent.id)] }), decode: bytes => BigInt(decodeFunctionResult({ abi: identityEffectAbi, functionName: 'applications', data: bytes })[7]) };
            }
            else if (intent.kind === 'identity.challengeMember') {
                read = { to: tx.to, data: encodeFunctionData({ abi: identityEffectAbi, functionName: 'activeMemberChallengeOf', args: [intent.member] }), decode: bytes => decodeFunctionResult({ abi: identityEffectAbi, functionName: 'activeMemberChallengeOf', data: bytes }) };
            }
            else if (intent.kind === 'identity.defendMember' || intent.kind === 'identity.defaultMember' || intent.kind === 'identity.resolveMember') {
                read = { to: tx.to, data: encodeFunctionData({ abi: identityEffectAbi, functionName: 'memberChallenges', args: [BigInt(intent.id)] }), decode: bytes => BigInt(decodeFunctionResult({ abi: identityEffectAbi, functionName: 'memberChallenges', data: bytes })[7]) };
            }
            else if (intent.kind === 'token.approve' || intent.kind === 'token.swapApproval' || intent.kind === 'token.legacyApproval') {
                const spender = intent.kind === 'token.legacyApproval' ? funding?.to : intent.kind === 'token.swapApproval' ? deployment.contracts.SwapRouter?.address : intent.funding === 'conviction.stake' ? deployment.contracts.ConvictionVoting?.address : intent.funding === 'keeper.stake' ? deployment.contracts.KeeperCore?.address : intent.funding === 'identity.deposit' ? deployment.contracts.IdentityStakeRegistry?.address : intent.funding === 'identity.depositAndApply' ? deployment.contracts.IdentityRegistry?.address : deployment.collateralSpender;
                if (!spender)
                    throw new Error('Collateral spender missing.');
                read = { to: tx.to, data: encodeFunctionData({ abi: erc20Abi, functionName: 'allowance', args: [tx.from, spender] }), decode: bytes => decodeFunctionResult({ abi: erc20Abi, functionName: 'allowance', data: bytes }) };
            }
            else if (intent.kind === 'decision.newVote' || (intent.kind === 'conviction.addProposal' || intent.kind === 'conviction.addSignalingProposal')) {
                const agreement = deployment.contracts.Agreement?.address;
                const staking = deployment.contracts.AgreementStaking?.address;
                if (!agreement || !staking || !deployment.collateralSpender)
                    throw new Error('Agreement collateral binding is missing.');
                await this.checkAgreementStakeBinding(blockNumber);
                const collateral = await this.requiredApproval(intent, tx.from, agreement, blockNumber);
                expected = collateral.required;
                read = { to: staking, data: encodeFunctionData({ abi: agreementStakeBindingAbi, functionName: 'getLock', args: [tx.from, agreement] }), decode: bytes => decodeFunctionResult({ abi: agreementStakeBindingAbi, functionName: 'getLock', data: bytes })[0] };
            }
            else if (intent.kind === 'agreement.challenge') {
                const agreement = deployment.contracts.Agreement?.address;
                if (!agreement || !deployment.collateralSpender)
                    throw new Error('Agreement collateral binding is missing.');
                const action = await client.readContract({ address: agreement, abi: agreementAbi, functionName: 'getAction', args: [BigInt(intent.actionId)], blockNumber });
                const requirement = await client.readContract({ address: agreement, abi: agreementAbi, functionName: 'getCollateralRequirement', args: [action[0], action[2]], blockNumber });
                const token = deployment.contracts.Honey?.address;
                if (!token || token.toLowerCase() !== requirement[0].toLowerCase())
                    throw new Error('Collateral token mismatch.');
                // The Agreement holds both the challenge collateral and the dispute fee.
                expected = (await this.requiredApproval(intent, tx.from, agreement, blockNumber)).required;
                read = { to: token, data: encodeFunctionData({ abi: erc20Abi, functionName: 'balanceOf', args: [deployment.collateralSpender] }), decode: bytes => decodeFunctionResult({ abi: erc20Abi, functionName: 'balanceOf', data: bytes }) };
            }
            if (!read)
                return { success: true, gas };
            const callsToSimulate = [{ to: read.to, data: read.data }, { account: tx.from, to: tx.to, data: tx.data, value: tx.value }, { to: read.to, data: read.data }];
            if (intent.kind === 'token.approve' || intent.kind === 'token.swapApproval' || intent.kind === 'token.legacyApproval') {
                if (!funding)
                    throw new Error('Funding simulation is unavailable.');
                if (BigInt(intent.amount) === 0n) {
                    const spender = intent.kind === 'token.legacyApproval' ? funding.to : intent.kind === 'token.swapApproval' ? deployment.contracts.SwapRouter?.address : intent.funding === 'conviction.stake' ? deployment.contracts.ConvictionVoting?.address : intent.funding === 'keeper.stake' ? deployment.contracts.KeeperCore?.address : intent.funding === 'identity.deposit' ? deployment.contracts.IdentityStakeRegistry?.address : intent.funding === 'identity.depositAndApply' ? deployment.contracts.IdentityRegistry?.address : deployment.collateralSpender;
                    if (!spender)
                        throw new Error('Funding spender is unavailable.');
                    callsToSimulate.push({ account: tx.from, to: tx.to, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [spender, funding.required] }) });
                }
                callsToSimulate.push({ account: tx.from, to: funding.to, data: funding.data });
            }
            const blocks = await simulateBlocks(client, { blockNumber, blocks: [{ calls: [...prior, ...callsToSimulate] }] });
            const all = blocks[0]?.calls;
            const calls = all?.slice(prior.length);
            if (!calls || calls.length !== callsToSimulate.length || all.some(c => c.status !== 'success'))
                throw new Error('Stateful simulation failed.');
            return { success: true, gas, effects: { before: read.decode(calls[0].data), after: read.decode(calls[2].data), ...(expected !== undefined ? { expected } : {}) } };
        }
    };
}
