import { decodeEventLog, decodeFunctionResult, encodeFunctionData, formatUnits, getAddress, padHex, parseAbi, parseUnits, stringToHex, type Address, type PublicClient } from 'viem';
import { simulateBlocks } from 'viem/actions';
import { validateIntent } from '../intents.js';
import { erc20Abi } from '../abis/erc20.js';
import { convictionVotingAbi } from '../abis/convictionVoting.js';
import { agreementAbi } from '../abis/agreement.js';
import { verifyDeployment, type Deployment } from '../deployments.js';
import { checkReader, CollateralShortfall } from '../check-reader.js';
import { checkTransaction } from '../check-transaction.js';
import type { AgreementAutoResolveOutcome } from '../check-receipt.js';
export type DeploymentBinding = {
  client: PublicClient;
  deployment: Deployment;
  /** Server-supplied private governance binding; absent means off. */
  privateFork?: import('../check-transaction.js').PrivateForkBinding;
  /** Server-side opt-in for verified public test-dao court progression checks. Never set from request input. */
  publicCourt?: 'web';
};
export type ProposalCreationInput = { from: Address; title: string; link: string; amount: string; stable: boolean; beneficiary: Address };
const raw = (amount: string) => parseUnits(amount, 18).toString();

export function webIntentNeedsLegacy(intent: unknown, fundingIntent?: unknown) {
  const kind = (value: unknown) => value && typeof value === 'object' && 'kind' in value ? (value as {kind?:unknown}).kind : undefined;
  return [kind(intent),kind(fundingIntent)].some(value => typeof value === 'string' && (value.startsWith('legacyKeeper.') || value === 'token.legacyApproval'));
}
export async function verifyCurrentForkBinding({ client, deployment }: DeploymentBinding) {
  const reader = checkReader(client, deployment);
  const { number } = await reader.latestBlock();
  const pins = Object.values(deployment.contracts).filter(pin => pin.proxy || pin.uupsImplementation);
  const [arbitrator] = await Promise.all([
    reader.currentAgreementArbitrator!(number),
    reader.checkIdentityBindings!(number),
    deployment.contracts.AgreementStaking && reader.checkAgreementStakeBinding!(number),
    ...pins.map(pin => verifyDeployment(deployment, pin.address, number, reader))
  ]);
  if (!deployment.agreementArbitrators.some(value => value.toLowerCase() === arbitrator.toLowerCase())) throw Error('Agreement arbitrator changed.');
}
export async function checkWebIntent({ client, deployment, privateFork, publicCourt }: DeploymentBinding, sender: Address, intent: unknown, fundingIntent?: unknown) {
  validateIntent(intent);
  if (intent.kind === 'token.approve' && intent.funding === 'conviction.stake') throw Error('Proposal support uses your balance directly.');
  if (fundingIntent !== undefined) validateIntent(fundingIntent);
  return checkTransaction({ intent, ...(fundingIntent ? { fundingIntent } : {}), ...(privateFork ? { privateFork } : {}), ...(publicCourt === 'web' ? { publicCourt } : {}), from: sender, deployment, gasCap: 3_000_000n, reader: checkReader(client, deployment) });
}
export async function proposalConfig({ client, deployment }: DeploymentBinding) {
  const conviction = deployment.contracts.ConvictionVoting?.address;
  if (!conviction) throw new Error('Conviction Voting is unavailable.');
  const block = await client.getBlock();
  if (block.number === null || !block.hash) throw new Error('Current block is unavailable.');
  const stableAbi = parseAbi(['function stableTokenOracle() view returns (address)']);
  const honey = deployment.contracts.Honey?.address;
  if (!honey) throw new Error('Collateral token is unavailable.');
  const agreement = deployment.contracts.Agreement?.address;
  if (!agreement) throw new Error('Agreement binding is unavailable.');
  const [info,oracle,symbol,decimals] = await Promise.all([
    client.readContract({address:agreement,abi:parseAbi(['function getDisputableInfo(address) view returns (bool activated,uint256 currentCollateralRequirementId)']),functionName:'getDisputableInfo',args:[conviction],blockNumber:block.number}),
    client.readContract({address:conviction,abi:stableAbi,functionName:'stableTokenOracle',blockNumber:block.number}),
    client.readContract({address:honey,abi:erc20Abi,functionName:'symbol',blockNumber:block.number}),
    client.readContract({address:honey,abi:erc20Abi,functionName:'decimals',blockNumber:block.number})
  ]);
  if (!/^[a-zA-Z0-9._-]{1,16}$/.test(symbol) || decimals !== 18) throw new Error('Collateral token metadata is unavailable.');
  const pool = await (async () => {
    const read = (functionName:'vault'|'requestToken'|'maxRatio'|'D') => client.readContract({address:conviction,abi:convictionVotingAbi,functionName,blockNumber:block.number!});
    const [vault,token,ratio,base] = await Promise.all([read('vault'),read('requestToken'),read('maxRatio'),read('D')]);
    if (typeof vault !== 'string' || typeof token !== 'string' || typeof ratio !== 'bigint' || typeof base !== 'bigint' || !base) return null;
    const [balance,symbol,decimals] = await Promise.all([
      client.readContract({address:token,abi:erc20Abi,functionName:'balanceOf',args:[vault],blockNumber:block.number!}),
      client.readContract({address:token,abi:erc20Abi,functionName:'symbol',blockNumber:block.number!}),
      client.readContract({address:token,abi:erc20Abi,functionName:'decimals',blockNumber:block.number!})
    ]);
    if (!/^[a-zA-Z0-9._-]{1,16}$/.test(symbol)) return null;
    const product = balance * ratio;
    return {balance:String(balance),maximum:String(product ? (product-1n)/base : 0n),symbol,decimals,ratio:String(ratio),base:String(base)};
  })().catch(() => null);
  const observed = await client.getBlock({blockNumber:block.number});
  if (!observed.hash || observed.hash.toLowerCase() !== block.hash.toLowerCase()) throw new Error('Stable configuration block changed.');
  const creationStatus = !info[0] ? 'inactive' : deployment.label === 'test-dao' && !deployment.agreementStakingFactory ? 'unconfigured' : 'ready';
  return {creationStatus,pool,stableAvailable:!/^0x0{40}$/i.test(oracle),token:{symbol,decimals},block:String(block.number)};
}
export async function proposalCreationPreview({ client, deployment, privateFork }: DeploymentBinding, input: ProposalCreationInput) {
  const agreement = deployment.contracts.Agreement?.address;
  const spender = deployment.collateralSpender;
  const conviction = deployment.contracts.ConvictionVoting;
  if (!agreement || !spender || !conviction?.proxy?.kernel) throw new Error('Agreement binding is unavailable.');
  const block = await client.getBlock();
  if (block.number === null || !block.hash) throw new Error('Current block is unavailable.');
  const sender = getAddress(input.from);
  const role = await client.readContract({address:conviction.address,abi:parseAbi(['function CREATE_PROPOSALS_ROLE() view returns (bytes32)']),functionName:'CREATE_PROPOSALS_ROLE',blockNumber:block.number});
  const permissionAbi = parseAbi(['function hasPermission(address,address,bytes32,bytes) view returns (bool)']);
  const permissionArgs = [sender,conviction.address,role,padHex(sender,{size:32})] as const;
  const [signer, setting] = await Promise.all([client.readContract({address:agreement,abi:agreementAbi,functionName:'getSigner',args:[sender],blockNumber:block.number}),client.readContract({address:agreement,abi:agreementAbi,functionName:'getCurrentSettingId',blockNumber:block.number})]);
  let permitted: boolean;
  if (signer[1]) {
    const calls = (await simulateBlocks(client,{blockNumber:block.number,blocks:[{calls:[{account:sender,to:agreement,data:encodeFunctionData({abi:agreementAbi,functionName:'sign',args:[setting]})},{to:conviction.proxy.kernel,data:encodeFunctionData({abi:permissionAbi,functionName:'hasPermission',args:permissionArgs})}]}]}))[0]?.calls;
    if (!calls || calls.length !== 2 || calls.some(call => call.status !== 'success')) throw new Error('Could not verify proposal permission.');
    permitted = decodeFunctionResult({abi:permissionAbi,functionName:'hasPermission',data:calls[1]!.data});
  } else permitted = await client.readContract({address:conviction.proxy.kernel,abi:permissionAbi,functionName:'hasPermission',args:permissionArgs,blockNumber:block.number});
  if (!permitted) return {step:'refused',message:"This wallet isn't permitted to create proposals in this DAO."};
  if (deployment.label === 'test-dao' && !deployment.agreementStakingFactory) return {step:'refused',message:'Proposal creation is not available on this deployment yet.'};
  if (input.stable) {
    const stableAbi = parseAbi(['function stableToken() view returns (address)','function stableTokenOracle() view returns (address)']);
    const [token, oracle] = await Promise.all([client.readContract({address:conviction.address,abi:stableAbi,functionName:'stableToken',blockNumber:block.number}),client.readContract({address:conviction.address,abi:stableAbi,functionName:'stableTokenOracle',blockNumber:block.number})]);
    const codes = await Promise.all([client.getCode({address:token,blockNumber:block.number}),client.getCode({address:oracle,blockNumber:block.number})]);
    if (/^0x0{40}$/i.test(token) || /^0x0{40}$/i.test(oracle) || codes.some(code => !code || code === '0x')) return {step:'refused',message:'Stable requests are unavailable because this DAO has no stable token or price oracle configured. Choose HNY.'};
  }
  const funding = BigInt(raw(input.amount)) === 0n ? {kind:'conviction.addSignalingProposal' as const,title:input.title,link:stringToHex(input.link)} : { kind: 'conviction.addProposal' as const, title: input.title, link: stringToHex(input.link), amount: raw(input.amount), stable: input.stable, beneficiary: input.beneficiary };
  const reader = checkReader(client, deployment);
  if (!reader.proposalSequence) throw new Error('Agreement collateral sequence is unavailable.');
  let sequence;
  try {
    sequence = await reader.proposalSequence(funding,sender,block.number);
  } catch (error) {
    if (!(error instanceof CollateralShortfall)) throw error;
    const [symbol, decimals] = await Promise.all([
      client.readContract({address:error.token,abi:erc20Abi,functionName:'symbol',blockNumber:block.number}),
      client.readContract({address:error.token,abi:erc20Abi,functionName:'decimals',blockNumber:block.number})
    ]);
    if (!/^[A-Za-z0-9._-]{1,16}$/.test(symbol) || decimals > 36) throw new Error('Invalid collateral token metadata.');
    return {step:'refused',message:`Add ${formatUnits(error.missing,decimals)} ${symbol} to this wallet to cover the Agreement collateral.`};
  }
  const nextIntent = sequence.steps[0]!.intent;
  const step = nextIntent.kind === 'agreement.sign' ? 'sign' : nextIntent.kind === 'token.approve' ? (nextIntent.amount === '0' ? 'clear' : 'approval') : nextIntent.kind === 'agreement.approveAndStake' || nextIntent.kind === 'agreement.stakeCollateral' ? 'stake' : nextIntent.kind === 'agreement.allowCollateralManager' || nextIntent.kind === 'agreement.increaseCollateralAllowance' ? 'manager' : 'proposal';
  const data = { step, nextIntent, collateralRaw:String(sequence.collateral), reusedDeposit:sequence.reused === true, sequence:sequence.steps.map(item => ({kind:item.intent.kind,...('amount' in item.intent && item.intent.kind !== 'conviction.addProposal' ? {amount:item.intent.amount} : {}),to:item.to})) };
  const first = sequence.steps[0]!;
  return checkWebPreview({client,deployment,...(privateFork ? { privateFork } : {})}, sender, nextIntent, {...data, tx:{chainId:deployment.chainId,from:sender,to:first.to,data:first.data,value:'0'}}, nextIntent.kind === funding.kind ? undefined : funding);
}
export type PreviewDetails = {
  tx: { chainId: number; from: Address; to: Address; data: `0x${string}`; value: string };
  challengerCollateralRaw?: string;
  arbitratorFeeRaw?: string;
  submitterFeeRaw?: string;
  applicationBond?: string;
  challengeBond?: string;
  responseBond?: string;
  deadline?: string;
  application?: { challengeDeadline?: string };
  memberChallenge?: { responseDeadline?: string };
};

export async function checkWebPreview<T extends PreviewDetails>({ client, deployment, privateFork, publicCourt }: DeploymentBinding, sender: Address, intent: unknown, data: T, fundingIntent?: unknown) {
  const tx = data.tx;
  if (!sender || getAddress(sender) !== getAddress(tx.from)) throw new Error('Preview sender does not match the request.');
  const checked = await checkTransaction({ intent, ...(fundingIntent ? { fundingIntent } : {}), ...(privateFork ? { privateFork } : {}), ...(publicCourt === 'web' ? { publicCourt } : {}), from: getAddress(tx.from), deployment, gasCap: 3_000_000n, reader: checkReader(client, deployment) });
  if (typeof checked.contract !== 'string' || !checked.contract.trim()) throw new Error('Contract name is unavailable; the signing preview cannot be prepared.');
  if (tx.chainId !== deployment.chainId || checked.to.toLowerCase() !== tx.to.toLowerCase() || checked.data.toLowerCase() !== tx.data.toLowerCase() || tx.value !== '0') throw new Error('Preview transaction does not match its intent.');
  const amounts: Array<{ label: string; raw: string; requestToken?: boolean }> = [];
  const action = checked.intent;
  if ('amount' in action && typeof action.amount === 'string') amounts.push({ label: action.kind === 'token.approve' ? 'Exact approval' : action.kind === 'conviction.addProposal' ? 'Requested amount' : action.kind === 'identity.approveAndApply' ? 'Deposit at risk' : 'Amount', raw: action.amount, ...(action.kind === 'conviction.addProposal' ? { requestToken: true } : {}) });
  if (action.kind === 'keeper.stake') amounts.push({ label: 'Target stake', raw: action.target });
  if (action.kind === 'agreement.challenge') amounts.push({ label: 'Settlement offer', raw: action.offer });
  if (checked.collateralAtRisk !== undefined && data.challengerCollateralRaw === undefined) amounts.push({ label: 'Collateral at risk', raw: checked.collateralAtRisk });
  if (data.challengerCollateralRaw !== undefined) amounts.push({ label: 'Collateral at risk', raw: String(data.challengerCollateralRaw) });
  if (data.arbitratorFeeRaw !== undefined) amounts.push({ label: 'Disputes fee', raw: String(data.arbitratorFeeRaw) });
  if (data.submitterFeeRaw !== undefined) amounts.push({ label: 'Disputes fee', raw: String(data.submitterFeeRaw) });
  if ((action.kind === 'identity.apply' || action.kind === 'identity.depositAndApply') && data.applicationBond !== undefined) amounts.push({ label: 'Deposit at risk', raw: String(data.applicationBond) });
  if ((action.kind === 'identity.challengeApplication' || action.kind === 'identity.challengeMember') && data.challengeBond !== undefined) amounts.push({ label: 'Deposit at risk', raw: String(data.challengeBond) });
  if ((action.kind === 'identity.defendApplication' || action.kind === 'identity.defendMember') && data.responseBond !== undefined) amounts.push({ label: 'Deposit at risk', raw: String(data.responseBond) });
  const formatted: Array<{ label: string; value: string }> = [];
  if (amounts.length) {
    const honey = deployment.contracts.Honey?.address;
    if (!honey) throw new Error('Token metadata is unavailable.');
    const requestToken = amounts.some(item => item.requestToken) ? checked.intent.kind === 'conviction.addProposal' && checked.intent.stable ? await client.readContract({address:deployment.contracts.ConvictionVoting!.address,abi:parseAbi(['function stableToken() view returns (address)']),functionName:'stableToken',blockNumber:BigInt(checked.simulation.blockNumber)}) : await client.readContract({ address: deployment.contracts.ConvictionVoting!.address, abi: convictionVotingAbi, functionName: 'requestToken', blockNumber: BigInt(checked.simulation.blockNumber) }) : honey;
    const metadata = new Map<string, { symbol: string; decimals: number }>();
    for (const item of amounts) {
      const token = item.requestToken ? requestToken : honey;
      let info = metadata.get(token.toLowerCase());
      if (!info) {
        const [symbol, decimals] = await Promise.all([
          client.readContract({ address: token, abi: erc20Abi, functionName: 'symbol', blockNumber: BigInt(checked.simulation.blockNumber) }),
          client.readContract({ address: token, abi: erc20Abi, functionName: 'decimals', blockNumber: BigInt(checked.simulation.blockNumber) })
        ]);
        if (!/^[A-Za-z0-9._-]{1,16}$/.test(symbol) || decimals < 0 || decimals > 36) throw new Error('Token metadata is invalid.');
        info = { symbol, decimals }; metadata.set(token.toLowerCase(), info);
      }
      formatted.push({ label: item.label, value: `${formatUnits(BigInt(item.raw), info.decimals)} ${info.symbol}` });
    }
  }
  const deadline = data.deadline ?? data.application?.challengeDeadline ?? data.memberChallenge?.responseDeadline;
  return { ...data, deployment: checked.deployment, simulation: 'success', tx: { ...tx, ...(checked.calls ? {calls:checked.calls} : {}), intent: checked.intent, ...(checked.fundingIntent ? { fundingIntent: checked.fundingIntent } : {}), deployment: checked.deployment, contract: checked.contract, method: checked.method, simulation: checked.simulation, display: { action: checked.intent.kind.replaceAll('.', ' '), amounts: formatted, ...(deadline ? { deadline: String(deadline) } : {}) } } };
}

type WalletCallFrame = {type?:string;from?:string;to?:string;input?:string;value?:string;error?:string;calls?:WalletCallFrame[]};
export function executedWalletCall(frame:WalletCallFrame, sender:Address, target:Address, data:string):boolean {
  if (frame.error) return false;
  if (frame.type === 'CALL' && frame.from?.toLowerCase() === sender.toLowerCase() &&
      frame.to?.toLowerCase() === target.toLowerCase() && frame.input?.toLowerCase() === data.toLowerCase() &&
      BigInt(frame.value ?? '0x0') === 0n) return true;
  return frame.calls?.some(child => executedWalletCall(child,sender,target,data)) ?? false;
}

export type ReceiptDivergenceDetail = { scope: 'period' | 'phase'; expected: number; observed: number; coreId?: string };
export type WebReceiptResult =
  | { status: 'success'; blockNumber: string; hash: `0x${string}`; proposalId?: string; agreementAutoResolve?: Exclude<AgreementAutoResolveOutcome, null> }
  | { status: 'divergent'; blockNumber: string; hash: `0x${string}`; divergence: ReceiptDivergenceDetail };

/** Verify the mined transaction and its events against a freshly reconstructed intent. */
export async function checkWebReceipt({ client, deployment }: DeploymentBinding, sender: Address, intent: unknown, hash: `0x${string}`, fundingIntent?: unknown, walletBatch = false): Promise<WebReceiptResult> {
  validateIntent(intent);
  if (fundingIntent !== undefined) validateIntent(fundingIntent);
  const { buildIntent } = await import('../intents.js');
  const fundingKind = fundingIntent && typeof fundingIntent === 'object' && 'kind' in fundingIntent ? fundingIntent.kind : undefined;
  const legacySpender = fundingKind === 'legacyKeeper.stake' ? deployment.contracts.LegacyKeeperRegistry?.address : fundingKind === 'legacyKeeper.appeal' || fundingKind === 'legacyKeeper.confirmAppeal' ? deployment.contracts.LegacyDisputeManager?.address : undefined;
  const built = buildIntent(intent, { collateral: deployment.collateralSpender, agreementStake: deployment.contracts.AgreementStaking?.address, conviction: deployment.contracts.ConvictionVoting?.address, keeper: deployment.contracts.KeeperCore?.address, identityStake: deployment.contracts.IdentityStakeRegistry?.address, identityManager: deployment.contracts.IdentityRegistry?.address, identityArbitrator: deployment.contracts.IdentityArbitrator?.address, swapRouter:deployment.contracts.SwapRouter?.address, legacySpender });
  const receipt = await client.getTransactionReceipt({ hash });
  const reader = checkReader(client, deployment);
  const moduleCall = built.contract === 'KeeperSortition';
  let keeperSortition: Address | undefined;
  if (built.intent.kind === 'keeper.stake' || moduleCall) {
    const [atSeed, atReceipt] = await Promise.all([reader.keeperSortition(deployment.checkpoint!.blockNumber), reader.keeperSortition(receipt.blockNumber)]);
    if (atSeed.toLowerCase() !== atReceipt.toLowerCase()) throw new Error('Keeper module changed.');
    keeperSortition = atSeed;
  }
  const target = moduleCall ? {address:keeperSortition!} : built.intent.kind === 'token.legacyApproval' || built.intent.kind === 'token.swapApproval' ? {address:built.intent.token} : deployment.contracts[built.contract];
  if (!target) throw new Error('Receipt target is not pinned.');
  const tx = await client.getTransaction({ hash });
  const block = await client.getBlock({ blockNumber: receipt.blockNumber });
  if (!block.hash || block.hash.toLowerCase() !== receipt.blockHash.toLowerCase() || tx.blockHash !== receipt.blockHash) throw new Error('Receipt block changed.');
  if ((receipt.transactionHash && receipt.transactionHash.toLowerCase() !== hash.toLowerCase()) || (tx.hash && tx.hash.toLowerCase() !== hash.toLowerCase())) throw new Error('Receipt transaction hash mismatch.');
  const direct = tx.from.toLowerCase() === sender.toLowerCase() && tx.to?.toLowerCase() === target.address.toLowerCase() && tx.input.toLowerCase() === built.data.toLowerCase() && tx.value === 0n && (receipt.from === undefined || receipt.from.toLowerCase() === sender.toLowerCase()) && (receipt.to === undefined || (receipt.to !== null && receipt.to.toLowerCase() === target.address.toLowerCase()));
  if (!direct) {
    if (!walletBatch || deployment.label !== 'test-dao') throw new Error('Mined transaction does not match the intent.');
    // Bundlers and smart wallets can be the outer transaction sender. Verify the executed
    // account-to-target CALL and its ancestors on our RPC before checking pinned events.
    const frame = await client.transport.request({method:'debug_traceTransaction',params:[hash,{tracer:'callTracer',timeout:'5s'}]}) as WalletCallFrame;
    if (!executedWalletCall(frame,sender,target.address,built.data)) throw new Error('Mined wallet calls do not match the intent.');
  }
  const { verifyDeployment, deploymentReader } = await import('../deployments.js');
  if (await verifyDeployment(deployment, moduleCall ? deployment.contracts.KeeperCore!.address : target.address, receipt.blockNumber, deploymentReader(client)) !== (moduleCall ? 'KeeperCore' : built.contract)) throw new Error('Receipt deployment mismatch.');
  if (built.intent.kind === 'token.legacyApproval' && (!legacySpender || !['LegacyKeeperRegistry','LegacyDisputeManager'].includes(await verifyDeployment(deployment,legacySpender,receipt.blockNumber,deploymentReader(client))))) throw new Error('Receipt legacy funding target mismatch.');
  if (deployment.label === 'test-dao') {
    if (!deployment.contracts.Agreement || await verifyDeployment(deployment, deployment.contracts.Agreement.address, receipt.blockNumber, deploymentReader(client)) !== 'Agreement') throw new Error('Receipt Agreement binding mismatch.');
    const current = await reader.currentAgreementArbitrator!(receipt.blockNumber);
    if (!deployment.agreementArbitrators.some(a => a.toLowerCase() === current.toLowerCase())) throw new Error('Receipt Agreement arbitrator mismatch.');
  }
  if (built.intent.kind === 'agreement.retrieve' || built.intent.kind === 'agreement.approveAndStake' || built.intent.kind === 'agreement.stakeCollateral' || built.intent.kind === 'agreement.allowCollateralManager' || built.intent.kind === 'agreement.increaseCollateralAllowance' || (built.intent.kind === 'token.approve' && built.intent.funding === 'agreement.staking')) {
    if (!deployment.contracts.Agreement || await verifyDeployment(deployment,deployment.contracts.Agreement.address,receipt.blockNumber,deploymentReader(client)) !== 'Agreement' || !reader.checkAgreementStakeBinding) throw new Error('Receipt Agreement staking binding mismatch.');
    await reader.checkAgreementStakeBinding(receipt.blockNumber);
  }
  if (built.intent.kind === 'identity.approveManager' || built.intent.kind === 'identity.approveAndApply') {
    const manager = deployment.contracts.IdentityRegistry;
    if (!manager || await verifyDeployment(deployment, manager.address, receipt.blockNumber, reader) !== 'IdentityRegistry') throw new Error('Receipt identity manager binding mismatch.');
  }
  if (built.intent.kind.startsWith('identity.') || (built.intent.kind === 'token.approve' && (built.intent.funding === 'identity.deposit' || built.intent.funding === 'identity.depositAndApply'))) await reader.checkIdentityBindings(receipt.blockNumber);
  if (built.intent.kind === 'case.openAppeal' || built.intent.kind === 'case.closeAppeal' || built.intent.kind === 'case.settleRewards' || built.intent.kind === 'case.deliverRuling') await reader.casePeriod(BigInt(built.intent.coreId), receipt.blockNumber);
  if (built.intent.kind === 'case.draw' || built.intent.kind === 'case.startVoting') { if (!reader.checkHoneyCase) throw new Error('Receipt case binding is unavailable.'); await reader.checkHoneyCase(BigInt(built.intent.actionId), BigInt(built.intent.coreId), receipt.blockNumber); }
  if (built.intent.kind === 'keeper.ballot') { await reader.casePeriod(BigInt(built.intent.disputeId), receipt.blockNumber); await reader.checkBallotBinding(BigInt(built.intent.disputeId), BigInt(built.intent.roundId), receipt.blockNumber); }
  if (built.intent.kind === 'agreement.evidence' || built.intent.kind === 'agreement.resolve') {
    const [arbitrator, dispute] = await Promise.all([reader.agreementArbitrator(BigInt(built.intent.actionId), receipt.blockNumber), reader.agreementDispute(BigInt(built.intent.actionId), receipt.blockNumber)]);
    if (!deployment.agreementArbitrators.some(a => a.toLowerCase() === arbitrator.toLowerCase()) || dispute !== BigInt(built.intent.disputeId)) throw new Error('Receipt Agreement binding mismatch.');
  }
  const { checkReceipt, parseAgreementAutoResolve, ReceiptDivergence } = await import('../check-receipt.js');
  try {
    checkReceipt({ deployment: deployment.label, from: sender, to: target.address, data: built.data, value: '0', intent: built.intent, ...(fundingIntent ? { fundingIntent: buildIntent(fundingIntent, { collateral: deployment.collateralSpender, agreementStake: deployment.contracts.AgreementStaking?.address, conviction: deployment.contracts.ConvictionVoting?.address, keeper: deployment.contracts.KeeperCore?.address, identityStake: deployment.contracts.IdentityStakeRegistry?.address, identityManager: deployment.contracts.IdentityRegistry?.address, identityArbitrator: deployment.contracts.IdentityArbitrator?.address }).intent } : {}), ...(keeperSortition ? { keeperSortition } : {}), contract: built.contract, method: built.method, simulation: { status: 'success', blockNumber: receipt.blockNumber.toString(), blockHash: receipt.blockHash, gas: receipt.gasUsed.toString() } }, deployment, receipt);
  } catch (error) {
    // Only a direct, non-batched transaction that passed every signed check above can report a typed
    // step divergence; batched or indirectly attributed receipts never upgrade a mismatch.
    if (error instanceof ReceiptDivergence && direct && !walletBatch) {
      return { status: 'divergent' as const, blockNumber: receipt.blockNumber.toString(), hash, divergence: { scope: error.scope, expected: error.expected, observed: error.observed, ...(error.coreId !== undefined ? { coreId: error.coreId } : {}) } };
    }
    throw error;
  }
  if (built.intent.kind === 'conviction.addProposal' || built.intent.kind === 'conviction.addSignalingProposal') {
    const intent = built.intent;
    const matches = receipt.logs.flatMap(log => {
      if (log.address.toLowerCase() !== target.address.toLowerCase()) return [];
      try {
        const event = decodeEventLog({abi:convictionVotingAbi,data:log.data,topics:log.topics});
        if (event.eventName !== 'ProposalAdded') return [];
        const a = event.args;
        const matchesFields = intent.kind === 'conviction.addProposal' ? a.amount === BigInt(intent.amount) && a.stable === intent.stable && a.beneficiary.toLowerCase() === intent.beneficiary.toLowerCase() : a.amount === 0n && a.stable === false && /^0x0{40}$/i.test(a.beneficiary);
        return a.entity.toLowerCase() === sender.toLowerCase() && a.title === intent.title && a.link.toLowerCase() === intent.link.toLowerCase() && matchesFields ? [String(a.id)] : [];
      } catch { return []; }
    });
    if (matches.length !== 1) throw new Error('Proposal receipt does not identify exactly one matching proposal.');
    return { status:'success' as const,blockNumber:receipt.blockNumber.toString(),hash,proposalId:matches[0]! };
  }
  if (built.intent.kind === 'case.deliverRuling') {
    const agreementAutoResolve = parseAgreementAutoResolve(receipt, deployment, built.intent.coreId);
    return { status: 'success' as const, blockNumber: receipt.blockNumber.toString(), hash, ...(agreementAutoResolve ? { agreementAutoResolve } : {}) };
  }
  return { status: 'success' as const, blockNumber: receipt.blockNumber.toString(), hash };
}
