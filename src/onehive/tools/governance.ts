import { encodeFunctionData, parseAbi, stringToHex } from 'viem';
import { convictionVotingAbi } from '../../abis/convictionVoting.js';
import { parseHnyAmount } from '../../amounts.js';
import { ONEHIVE, referenceAddress } from '../addresses.js';
import { requireChainClient, type ChainClient } from '../clients/chain.js';
import { buildTxPreview } from '../clients/tx.js';
import { simulateContractPreviewWithPolicy } from './tx-preflight.js';
import { fail, ok, type HexAddress, type OneHiveToolResult, type TxPreview } from '../schemas.js';

export type GovernanceGetProposalInput = { proposalId: string | number; chainId?: 100 | 10200 | 31337 };
export type GovernanceAddProposalTxInput = { title: string; link: string; requestedAmountHnyOrWxDai: string; stableRequestAmount: boolean; beneficiary: HexAddress; from?: HexAddress; chainId?: 100 | 10200 | 31337 };
export type GovernanceStakeTxInput = { proposalId: string | number; amountHny?: string; all?: boolean; from?: HexAddress; chainId?: 100 | 10200 | 31337 };
export type GovernanceWithdrawTxInput = GovernanceStakeTxInput;
export type GovernanceProposalActionInput = { proposalId: string | number; from?: HexAddress; chainId?: 100 | 10200 | 31337 };

export type { ConvictionProposalState } from '../../conviction.js';
import { readConvictionProposal as readProposal, type ConvictionProposalState } from '../../conviction.js';
export { ProposalNotFound } from '../../conviction.js';

type SimulationInput = {
  client: ChainClient;
  preview: TxPreview;
  functionName: string;
  args: unknown[];
  account: HexAddress | undefined;
  warnings: string[];
};

export function convictionVotingAddress(address?: HexAddress): HexAddress {
  return address ?? referenceAddress('onehive', 'convictionVoting', ONEHIVE.CONVICTION_VOTING);
}


async function simulateAndPolicy({ client, preview, functionName, args, account }: SimulationInput): Promise<TxPreview> {
  if (!account) throw new Error('A from address is required to simulate governance transaction previews.');
  preview.from = account;
  return simulateContractPreviewWithPolicy({ client, preview, abi: convictionVotingAbi, functionName, args, account });
}

export async function readConvictionProposal(input: GovernanceGetProposalInput, client: ChainClient, conviction?: HexAddress): Promise<ConvictionProposalState> {
  return readProposal(input, client, convictionVotingAddress(conviction));
}

export type BuildGovernancePreviewDeps = { client?: ChainClient; conviction?: HexAddress };

export async function buildAddProposalPreview(input: GovernanceAddProposalTxInput, deps: BuildGovernancePreviewDeps = {}): Promise<OneHiveToolResult<TxPreview>> {
  const warnings: string[] = [];
  const chainId = input.chainId ?? 100;
  const client = requireChainClient(deps.client);
  const requestedAmount = parseHnyAmount(input.requestedAmountHnyOrWxDai);
  if (input.stableRequestAmount) {
    const oracle = await client.readContract<string>({address:convictionVotingAddress(deps.conviction),abi:parseAbi(['function stableTokenOracle() view returns (address)']),functionName:'stableTokenOracle',args:[]});
    if (/^0x0{40}$/i.test(oracle)) return fail('stable_unavailable','Stable requests are unavailable because this DAO has no stable token oracle configured. Choose HNY.');
  }
  const signaling = requestedAmount === 0n;
  const args = signaling ? [input.title, stringToHex(input.link)] as const : [input.title, stringToHex(input.link), requestedAmount, input.stableRequestAmount, input.beneficiary] as const;
  const method = signaling ? 'addSignalingProposal' : 'addProposal';
  const data = signaling ? encodeFunctionData({ abi: convictionVotingAbi, functionName: 'addSignalingProposal', args: args as readonly [string, `0x${string}`] }) : encodeFunctionData({ abi: convictionVotingAbi, functionName: 'addProposal', args: args as readonly [string, `0x${string}`, bigint, boolean, HexAddress] });
  const account = input.from;
  const previewInput: Parameters<typeof buildTxPreview>[0] = {
    chainId,
    to: convictionVotingAddress(deps.conviction),
    data,
    contractName: 'ConvictionVoting',
    method,
    args: { ...input, requestedAmountWei: requestedAmount.toString() },
    humanSummary: `Create a Conviction Voting proposal titled "${input.title}" requesting ${input.requestedAmountHnyOrWxDai} token units for beneficiary ${input.beneficiary}.`,
    risk: 'high'
  };
  if (!account) return fail('from_required', 'A from address is required to simulate governance transaction previews.', undefined, false);
  previewInput.from = account;
  const preview = buildTxPreview(previewInput);
  const simulated = await simulateAndPolicy({ client, preview, functionName: method, args: [...args], account, warnings });
  if (simulated.simulation.status === 'revert') return fail('simulation_reverted', 'addProposal simulation reverted.', simulated, false);
  return ok(simulated, warnings);
}

export async function buildProposalTokenPreview(input: GovernanceStakeTxInput, kind: 'stake' | 'withdraw', deps: BuildGovernancePreviewDeps = {}): Promise<OneHiveToolResult<TxPreview>> {
  const warnings: string[] = [];
  const chainId = input.chainId ?? 100;
  const client = requireChainClient(deps.client);
  const proposal = await readConvictionProposal({ proposalId: input.proposalId, chainId }, client, deps.conviction);
  if (BigInt(proposal.proposalId) === 0n || (proposal.reservedAbstain && BigInt(proposal.proposalId) !== 1n)) return fail('reserved_proposal', 'This reserved slot cannot be used for support.', { proposal }, false);
  if (proposal.executed) return fail('proposal_executed', `Proposal ${proposal.proposalId} is already executed.`, { proposal }, false);
  if (proposal.statusCode !== 0 && proposal.statusCode !== 1 && kind === 'stake') return fail('proposal_closed', `Proposal ${proposal.proposalId} is not open for staking.`, { proposal }, false);

  const proposalId = BigInt(proposal.proposalId);
  const useAll = Boolean(input.all);
  if (useAll && input.amountHny) return fail('ambiguous_amount', `${kind} accepts either all=true or amountHny, not both.`, undefined, false);
  if (!useAll && !input.amountHny) return fail('amount_required', `${kind} requires amountHny unless all is true.`, undefined, false);
  const amount = input.amountHny ? parseHnyAmount(input.amountHny) : 0n;
  const functionName = kind === 'stake'
    ? (useAll ? 'stakeAllToProposal' : 'stakeToProposal')
    : (useAll ? 'withdrawAllFromProposal' : 'withdrawFromProposal');
  const args = useAll ? [proposalId] as [bigint] : [proposalId, amount] as [bigint, bigint];
  const data = encodeFunctionData({ abi: convictionVotingAbi, functionName, args } as Parameters<typeof encodeFunctionData>[0]);
  const account = input.from;
  const previewInput: Parameters<typeof buildTxPreview>[0] = {
    chainId,
    to: convictionVotingAddress(deps.conviction),
    data,
    contractName: 'ConvictionVoting',
    method: functionName,
    args: { proposalId: proposal.proposalId, all: useAll, amountHny: input.amountHny, amountWei: useAll ? undefined : amount.toString() },
    humanSummary: `${kind === 'stake' ? 'Stake to' : 'Withdraw from'} Conviction Voting proposal ${proposal.proposalId}${useAll ? ' using all available balance/stake' : ` amount ${input.amountHny} HNY`}.`,
    risk: 'medium'
  };
  if (!account) return fail('from_required', 'A from address is required to simulate governance transaction previews.', undefined, false);
  previewInput.from = account;
  const preview = buildTxPreview(previewInput);
  const simulated = await simulateAndPolicy({ client, preview, functionName, args, account, warnings });
  if (simulated.simulation.status === 'revert') return fail('simulation_reverted', `${functionName} simulation reverted.`, simulated, false);
  return ok(simulated, warnings);
}

export async function buildProposalActionPreview(input: GovernanceProposalActionInput, action: 'execute' | 'cancel', deps: BuildGovernancePreviewDeps = {}): Promise<OneHiveToolResult<TxPreview>> {
  const warnings: string[] = [];
  const chainId = input.chainId ?? 100;
  const client = requireChainClient(deps.client);
  const proposal = await readConvictionProposal({ proposalId: input.proposalId, chainId }, client, deps.conviction);
  if (proposal.reservedAbstain) return fail('reserved_abstain', 'The reserved abstention slot cannot be used for this action.', { proposal }, false);
  if (proposal.executed) return fail('proposal_executed', `Proposal ${proposal.proposalId} is already executed.`, { proposal }, false);
  if (!proposal.open) return fail('proposal_closed', `Proposal ${proposal.proposalId} is not open; refusing to build ${action} preview.`, { proposal }, false);

  const proposalId = BigInt(proposal.proposalId);
  const functionName = action === 'execute' ? 'executeProposal' : 'cancelProposal';
  const args = [proposalId] as [bigint];
  const data = encodeFunctionData({ abi: convictionVotingAbi, functionName, args });
  const account = input.from;
  const previewInput: Parameters<typeof buildTxPreview>[0] = {
    chainId,
    to: convictionVotingAddress(deps.conviction),
    data,
    contractName: 'ConvictionVoting',
    method: functionName,
    args: { proposalId: proposal.proposalId },
    humanSummary: `${action === 'execute' ? 'Execute' : 'Cancel'} Conviction Voting proposal ${proposal.proposalId}.`,
    risk: 'high'
  };
  if (!account) return fail('from_required', 'A from address is required to simulate governance transaction previews.', undefined, false);
  previewInput.from = account;
  const preview = buildTxPreview(previewInput);
  const simulated = await simulateAndPolicy({ client, preview, functionName, args, account, warnings });
  if (simulated.simulation.status === 'revert') return fail('simulation_reverted', `${functionName} simulation reverted.`, simulated, false);
  return ok(simulated, warnings);
}
