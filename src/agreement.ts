import { encodeAbiParameters, keccak256, parseAbi, zeroAddress, type Abi, type ContractFunctionArgs, type ContractFunctionName, type ContractFunctionReturnType } from 'viem';
import { agreementAbi, agreementChallengeStates, agreementResolutionAbi } from './abis/agreement.js';
import { convictionVotingAbi } from './abis/convictionVoting.js';
import { disputableVotingAbi } from './abis/disputableVoting.js';
import { adapterAbi } from './kleros-abis.js';
type HexAddress = `0x${string}`;
type ChainId = 100 | 10200 | 31337;
type ReadClient = { getBlockNumber(): Promise<bigint>; readContract<T = unknown>(request: { address: HexAddress; abi: readonly unknown[]; functionName: string; args?: unknown[]; blockNumber?: bigint }): Promise<T> };

// Agreement faf3df6d, KlerosAgreementAdapter and the vendored Honey/Kleros Core.
const coreDisputeAbi = parseAbi([
  'function disputes(uint256) view returns (uint96 courtID, address arbitrated, uint8 period, bool ruled, uint256 lastPeriodChange)'
]);

function atBlock(client: ReadClient, blockNumber: bigint) {
  return <A extends Abi, F extends ContractFunctionName<A, 'view'>>(address: HexAddress, abi: A, functionName: F,
    ...args: ContractFunctionArgs<A, 'view', F> & readonly unknown[]) =>
    client.readContract<ContractFunctionReturnType<A, 'view', F>>({ address, abi, functionName, args: [...args], blockNumber });
}

type Read = ReturnType<typeof atBlock>;
type Kind = 'configured-kleros-adapter' | 'legacy-celeste' | 'unknown';

export class AgreementLinkError extends Error {}

function sameAddress(a: HexAddress, b?: HexAddress) {
  return a.toLowerCase() === b?.toLowerCase();
}

async function readKlerosDispute(read: Read, arbitrator: HexAddress, agreement: HexAddress, id: bigint, warnings: string[]) {
  try {
    const [boundAgreement, core, [coreId, ruling, exists, finalised]] = await Promise.all([
      read(arbitrator, adapterAbi, 'agreement'), read(arbitrator, adapterAbi, 'core'), read(arbitrator, adapterAbi, 'disputes', id)
    ]);
    const expectedId = BigInt(keccak256(encodeAbiParameters([{ type: 'address' }, { type: 'uint256' }], [arbitrator, coreId])));
    if (!sameAddress(boundAgreement, agreement) || sameAddress(core, zeroAddress) || !exists || id !== expectedId ||
      (finalised && (ruling < 2n || ruling > 4n))) throw new Error();

    const adapter = { core, coreDisputeId: coreId.toString(), finalised, adapterAgreementRuling: finalised ? ruling.toString() : null };
    try {
      const [courtId, arbitrated, period, coreRuled] = await read(core, coreDisputeAbi, 'disputes', coreId);
      if (!sameAddress(arbitrated, arbitrator)) throw new Error();
      if (coreRuled !== finalised) warnings.push('Core and the adapter report different ruling finality.');
      return { ...adapter, currentCourtId: courtId.toString(), coreRuled, periodCode: period,
        period: ['evidence', 'commit', 'vote', 'appeal', 'execution'][period] ?? 'unknown' };
    } catch {
      warnings.push('Kleros Core dispute details are unavailable. Check the Core getter and arbitrated adapter.');
      return { ...adapter, currentCourtId: null, coreRuled: null, periodCode: null, period: null };
    }
  } catch {
    warnings.push('Kleros adapter dispute details are unavailable. Check the configured adapter, Agreement binding and namespaced dispute ID.');
    return null;
  }
}

async function readSelectedAction(read: Read, kind: 'conviction' | 'decision', agreement: HexAddress, id: bigint,
  getSetting: (id: bigint) => Promise<Setting>, warnings: string[], apps: { conviction: HexAddress; decision: HexAddress }) {
  const app = kind === 'conviction' ? apps.conviction : apps.decision;
  const actionId = kind === 'conviction' ? (await read(app, convictionVotingAbi, 'getProposal', id))[6]
    : (await read(app, disputableVotingAbi, 'getVote', id))[7];
  if (actionId === 0n) throw new AgreementLinkError('The selected app record has no linked Agreement action.');
  const [disputable, localId, collateralId, settingId, , closed, , challengeId, active] =
    await read(agreement, agreementAbi, 'getAction', actionId);
  if (!sameAddress(disputable, app) || localId !== id) throw new AgreementLinkError('The Agreement action points to a different app or local ID.');
  const setting = await getSetting(settingId);
  let challenge = null;
  if (challengeId !== 0n) {
    const [linkedActionId, challenger, , , , code, , , disputeId, ruling] = await read(agreement, agreementAbi, 'getChallenge', challengeId);
    if (linkedActionId !== actionId) throw new AgreementLinkError('The latest challenge points to a different Agreement action.');
    // Agreement's challenge enum differs from the arbitrator ruling codes (3 challenger, 4 submitter).
    const state = agreementChallengeStates[code] ?? 'Unknown';
    const resolved = state === 'Rejected' || state === 'Accepted' || state === 'Voided';
    // Zero is both the unassigned storage default and a valid arbitrator dispute ID.
    const disputed = state === 'Disputed' || resolved;
    if (state === 'Unknown') warnings.push('Unknown Agreement challenge state. Dispute and ruling linkage is ambiguous.');
    const court = disputed && setting.kind === 'configured-kleros-adapter'
      ? await readKlerosDispute(read, setting.arbitrator, agreement, disputeId, warnings) : null;
    if (resolved && court && court.adapterAgreementRuling !== ruling.toString()) {
      warnings.push('The resolved Agreement ruling and the configured adapter’s final ruling disagree.');
    }
    challenge = { challengeId: challengeId.toString(), challenger, active, stateCode: code, state,
      disputeId: disputed ? disputeId.toString() : null, agreementRuling: resolved ? ruling.toString() : null, court };
  }
  return { kind, app, appId: id.toString(), actionId: actionId.toString(), closed,
    collateralRequirementId: collateralId.toString(), setting, latestChallenge: challenge,
    challengeState: challenge?.state ?? 'Unchallenged' };
}

type Setting = {
  settingId: string; arbitrator: HexAddress; kind: Kind; aragonAppFeesCashier: HexAddress; title: string; content: string;
};


export async function readAgreementAtBlock(client: ReadClient, input: { proposalId?: string; adapter?: HexAddress }, chainId: ChainId, agreement: HexAddress, legacyCourt: HexAddress | undefined, selected: string | undefined, apps: { conviction: HexAddress; decision: HexAddress }) {
    const block = await client.getBlockNumber();
    const read = atBlock(client, block);
    const warnings: string[] = [];
    async function getSetting(id: bigint): Promise<Setting> {
      const [arbitrator, aragonAppFeesCashier, title, content] = await read(agreement, agreementResolutionAbi, 'getSetting', id);
      const kind = sameAddress(arbitrator, input.adapter) ? 'configured-kleros-adapter' : sameAddress(arbitrator, legacyCourt) ? 'legacy-celeste' : 'unknown';
      if (kind === 'legacy-celeste') warnings.push(`Setting ${id} uses legacy Celeste. Dispute details are available only for Honey/Kleros.`);
      if (kind === 'unknown') warnings.push(`Setting ${id} has an unrecognized arbitrator. Dispute-specific details are unavailable.`);
      return { settingId: id.toString(), arbitrator, kind, aragonAppFeesCashier, title, content };
    }
    const currentId = await read(agreement, agreementAbi, 'getCurrentSettingId');
    const currentSetting = await getSetting(currentId);
    const kind = input.proposalId === undefined ? 'decision' : 'conviction';
    const action = selected === undefined ? null : await readSelectedAction(read, kind, agreement, BigInt(selected),
      id => id === currentId ? Promise.resolve(currentSetting) : getSetting(id), warnings, apps);
    return { data: { chainId, blockNumber: block.toString(), agreement, currentSetting, action }, warnings };
}

/** Locate the unique challenge event within a caller-provided bounded scan at a pinned block. */
export async function readChallengeOpened(
  scan: (from: bigint, to: bigint) => Promise<readonly { actionId: bigint; challengeId: bigint; blockNumber: bigint }[]>,
  timestamp: (blockNumber: bigint) => Promise<bigint>,
  actionId: bigint, challengeId: bigint, fromBlock: bigint, blockNumber: bigint
): Promise<string | null> {
  if (fromBlock < 0n || blockNumber < fromBlock || blockNumber - fromBlock >= 10_000n) return null;
  const matches: { blockNumber: bigint }[] = [];
  for (let from = fromBlock; from <= blockNumber; from += 2_000n) {
    const to = from + 1_999n < blockNumber ? from + 1_999n : blockNumber;
    const logs = await scan(from, to);
    if (logs.length > 100) throw new Error('Too many challenge events.');
    for (const log of logs) {
      if (log.actionId !== actionId || log.challengeId !== challengeId || log.blockNumber < from || log.blockNumber > to) throw new Error('Invalid challenge event.');
      matches.push(log);
    }
  }
  if (matches.length !== 1) return null;
  const seconds = await timestamp(matches[0]!.blockNumber);
  if (seconds < 0n || seconds > 8_640_000_000_000n) throw new Error('Invalid event timestamp.');
  return new Date(Number(seconds) * 1000).toISOString();
}
