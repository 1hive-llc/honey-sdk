import { formatUnits, getAddress, parseAbi, type TransactionReceipt } from 'viem';
import { erc20Abi } from '../abis/erc20.js';
import { convictionVotingAbi } from '../abis/convictionVoting.js';
import { deploymentReader, verifyDeployment } from '../deployments.js';
import { checkReader } from '../check-reader.js';
import { checkTransaction } from '../check-transaction.js';
import { previewIntent } from './preview-intent.js';
import type { DeploymentBinding } from '../web/shared-policy.js';
import type { TxPreview } from './schemas.js';

/** Shared check for an existing CLI preview. */
export async function checkPreview(tx: TxPreview, { client, deployment }: DeploymentBinding) {
  if (!tx.from) throw new Error('Signing requires a sender.');
  if (tx.chainId !== deployment.chainId) throw new Error('Preview chain does not match the intent deployment.');
  const c = {
    Agreement: deployment.contracts.Agreement!.address,
    ConvictionVoting: deployment.contracts.ConvictionVoting!.address,
    KlerosCore: deployment.contracts.KeeperCore!.address,
    Honey: deployment.contracts.Honey!.address
  };
  const kind = tx.fundingIntent && typeof tx.fundingIntent === 'object' && 'kind' in tx.fundingIntent ? tx.fundingIntent.kind : undefined;
  const legacySpender = kind === 'legacyKeeper.stake' ? deployment.contracts.LegacyKeeperRegistry?.address : kind === 'legacyKeeper.appeal' || kind === 'legacyKeeper.confirmAppeal' ? deployment.contracts.LegacyDisputeManager?.address : undefined;
  const intent = previewIntent(tx, { collateral: getAddress(c.Agreement), agreementStake:deployment.contracts.AgreementStaking?.address, conviction: getAddress(c.ConvictionVoting), keeper: getAddress(c.KlerosCore), swapRouter: deployment.contracts.SwapRouter?.address, legacySpender });
  const checked = await checkTransaction({ intent, ...(tx.fundingIntent ? { fundingIntent: tx.fundingIntent } : {}), from: getAddress(tx.from), deployment, gasCap: 3_000_000n, reader: checkReader(client, deployment) });
  if (checked.to.toLowerCase() !== tx.to.toLowerCase()) throw new Error('Preview target does not match the intent deployment.');
  const amounts: Array<{ label: string; raw: string; requested?: boolean; token?: `0x${string}` }> = [];
  if ('amount' in checked.intent && typeof checked.intent.amount === 'string') amounts.push({ label: checked.intent.kind === 'token.approve' || checked.intent.kind === 'token.swapApproval' || checked.intent.kind === 'token.legacyApproval' ? 'Exact approval' : checked.intent.kind === 'conviction.addProposal' ? 'Requested amount' : 'Amount', raw: checked.intent.amount, ...(checked.intent.kind === 'conviction.addProposal' ? { requested: true } : {}) });
  if (checked.expectedStake !== undefined) amounts.push({ label: 'Stake amount', raw: checked.expectedStake });
  if (checked.intent.kind === 'swap.exactInput') amounts.push({ label: 'Minimum received', raw: checked.intent.limit, token: checked.intent.path[checked.intent.path.length - 1]! });
  if (checked.intent.kind === 'swap.exactOutput') amounts.push({ label: 'Maximum spent', raw: checked.intent.limit, token: checked.intent.path[0]! });
  if (checked.fundingIntent?.kind === 'swap.exactInput') amounts.push({ label: 'Minimum received', raw: checked.fundingIntent.limit, token: checked.fundingIntent.path[checked.fundingIntent.path.length - 1]! });
  if (checked.fundingIntent?.kind === 'swap.exactOutput') amounts.push({ label: 'Exact received', raw: checked.fundingIntent.amount, token: checked.fundingIntent.path[checked.fundingIntent.path.length - 1]! });
  if (checked.intent.kind === 'agreement.challenge') amounts.push({ label: 'Settlement offer', raw: checked.intent.offer });
  if (checked.collateralAtRisk !== undefined) amounts.push({ label: 'Collateral at risk', raw: checked.collateralAtRisk, ...(checked.collateralToken ? { token: checked.collateralToken } : {}) });
  const details: string[] = [];
  for (const item of amounts) {
    const token = item.token ?? (item.requested ? checked.intent.kind === 'conviction.addProposal' && checked.intent.stable ? await client.readContract({address:getAddress(c.ConvictionVoting),abi:parseAbi(['function stableToken() view returns (address)']),functionName:'stableToken',blockNumber:BigInt(checked.simulation.blockNumber)}) : await client.readContract({ address: getAddress(c.ConvictionVoting), abi: convictionVotingAbi, functionName: 'requestToken', blockNumber: BigInt(checked.simulation.blockNumber) }) : checked.intent.kind === 'token.swapApproval' || checked.intent.kind === 'token.legacyApproval' ? checked.intent.token : checked.intent.kind === 'swap.exactInput' ? checked.intent.path[0]! : checked.intent.kind === 'swap.exactOutput' ? checked.intent.path[checked.intent.path.length - 1]! : checked.intent.kind.startsWith('legacyKeeper.') ? deployment.tokens!.HNY! : getAddress(c.Honey));
    const [symbol, decimals] = await Promise.all([client.readContract({ address: token, abi: erc20Abi, functionName: 'symbol', blockNumber: BigInt(checked.simulation.blockNumber) }), client.readContract({ address: token, abi: erc20Abi, functionName: 'decimals', blockNumber: BigInt(checked.simulation.blockNumber) })]);
    if (!/^[A-Za-z0-9._-]{1,16}$/.test(symbol) || decimals > 36) throw new Error('Token metadata is invalid.');
    details.push(`${item.label}: ${formatUnits(BigInt(item.raw), decimals)} ${symbol}`);
  }
  if (checked.intent.kind === 'swap.exactInput' || checked.intent.kind === 'swap.exactOutput') details.push(`Deadline: ${checked.intent.deadline} (Unix seconds)`);
  if (checked.fundingIntent?.kind === 'swap.exactInput' || checked.fundingIntent?.kind === 'swap.exactOutput') details.push(`Deadline: ${checked.fundingIntent.deadline} (Unix seconds)`);
  return { ...checked, presentation: details.join('; ') };
}

/** Check the mined receipt and actual transaction against the previously checked intent. */
export async function checkMinedPreview(receipt: TransactionReceipt, checked: import('../check-transaction.js').CheckedTransaction, { client, deployment }: DeploymentBinding) {
  if (checked.deployment !== deployment.label) throw new Error('Receipt deployment does not match the checked intent.');
  const tx = await client.getTransaction({ hash: receipt.transactionHash });
  if (!tx.to || tx.to.toLowerCase() !== checked.to.toLowerCase() || tx.from.toLowerCase() !== checked.from.toLowerCase() || tx.input.toLowerCase() !== checked.data.toLowerCase() || tx.value !== 0n) throw new Error('Mined transaction does not match the checked intent.');
  const block = await client.getBlock({ blockNumber: receipt.blockNumber });
  if (!block.hash || block.hash.toLowerCase() !== receipt.blockHash.toLowerCase()) throw new Error('Receipt block is no longer canonical.');
  const contract = await verifyDeployment(deployment, checked.to, receipt.blockNumber, deploymentReader(client));
  if (contract !== checked.contract && !((checked.intent.kind === 'token.swapApproval' || checked.intent.kind === 'token.legacyApproval') && checked.intent.token.toLowerCase() === checked.to.toLowerCase() && Object.values(deployment.tokens ?? {}).some(token => token.toLowerCase() === checked.to.toLowerCase()))) throw new Error('Receipt deployment does not match the intent.');
  if (deployment.label === 'test-dao') {
    if (!deployment.contracts.Agreement || await verifyDeployment(deployment, deployment.contracts.Agreement.address, receipt.blockNumber, deploymentReader(client)) !== 'Agreement') throw new Error('Receipt Agreement binding mismatch.');
    const current = await checkReader(client, deployment).currentAgreementArbitrator!(receipt.blockNumber);
    if (!deployment.agreementArbitrators.some(a => a.toLowerCase() === current.toLowerCase())) throw new Error('Receipt Agreement arbitrator mismatch.');
  }
  if (checked.intent.kind === 'agreement.retrieve') {
    const reader = checkReader(client,deployment);
    if (!deployment.contracts.Agreement || await verifyDeployment(deployment,deployment.contracts.Agreement.address,receipt.blockNumber,deploymentReader(client)) !== 'Agreement' || !reader.checkAgreementStakeBinding) throw new Error('Receipt Agreement staking binding mismatch.');
    await reader.checkAgreementStakeBinding(receipt.blockNumber);
  }
  if (checked.keeperSortition && (await checkReader(client, deployment).keeperSortition(receipt.blockNumber)).toLowerCase() !== checked.keeperSortition.toLowerCase()) throw new Error('Keeper module changed before the receipt.');
  const { checkReceipt } = await import('../check-receipt.js');
  checkReceipt(checked, deployment, receipt);
  return { status: 'success' as const, blockNumber: receipt.blockNumber.toString(), gasUsed: receipt.gasUsed.toString() };
}
