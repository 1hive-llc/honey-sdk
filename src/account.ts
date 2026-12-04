import { isAddress, keccak256, parseAbi, stringToHex, zeroAddress, type Address } from 'viem';
import { disputableVotingAbi } from './abis/disputableVoting.js';

type Client = { readContract<T = unknown>(request: { address: Address; abi: readonly unknown[]; functionName: string; args?: unknown[]; blockNumber?: bigint }): Promise<T> };
const registryAbi = parseAbi(['function stakeRegistry() view returns (address)']);
const stakeAbi = parseAbi(['function stakeToken() view returns (address)', 'function lockedBalanceOf(address,bytes32) view returns (uint256)', 'function lockedBalanceOf(address) view returns (uint256)']);
const identityBond = keccak256(stringToHex('honey-v2.stake-context.identity-bond'));

/** Read only the identity bond context, excluding unrelated stake locks. */
export async function readIdentityBond(client: Client, registry: Address, account: Address, token: Address, blockNumber: bigint) {
  if (![registry, account, token].every(value => isAddress(value))) throw new Error('Invalid account or contract address.');
  const ledger = await client.readContract<Address>({address: registry, abi: registryAbi, functionName: 'stakeRegistry', blockNumber});
  if (!isAddress(ledger) || ledger.toLowerCase() === zeroAddress) throw new Error('Invalid identity stake registry.');
  const [stakeToken, locked, totalLocked] = await Promise.all([
    client.readContract<Address>({address: ledger, abi: stakeAbi, functionName: 'stakeToken', blockNumber}),
    client.readContract<bigint>({address: ledger, abi: stakeAbi, functionName: 'lockedBalanceOf', args: [account, identityBond], blockNumber}),
    client.readContract<bigint>({address: ledger, abi: stakeAbi, functionName: 'lockedBalanceOf', args: [account], blockNumber})
  ]);
  if (!isAddress(stakeToken) || stakeToken.toLowerCase() !== token.toLowerCase() || locked < 0n || totalLocked < locked) throw new Error('Invalid identity bond token or balance.');
  return {account, token: stakeToken, lockedRaw: String(locked), totalLockedRaw:String(totalLocked), block: String(blockNumber)};
}

/** Read eligibility and the account's recorded vote at one block. */
export async function readDecisionAccount(client: Client, voting: Address, voteId: string, account: Address, blockNumber: bigint) {
  if (!isAddress(voting) || !isAddress(account) || !/^(0|[1-9][0-9]*)$/.test(voteId) || BigInt(voteId) >= 2n ** 256n) throw new Error('Invalid Decision account read.');
  const args = [BigInt(voteId), account];
  const [canVote, cast] = await Promise.all([
    client.readContract<boolean>({address: voting, abi: disputableVotingAbi, functionName: 'canVote', args, blockNumber}),
    client.readContract<readonly [number, Address]>({address: voting, abi: disputableVotingAbi, functionName: 'getCastVote', args, blockNumber})
  ]);
  if (typeof canVote !== 'boolean' || !Array.isArray(cast) || !Number.isInteger(Number(cast[0])) || Number(cast[0]) < 0 || Number(cast[0]) > 2 || !isAddress(cast[1])) throw new Error('Invalid Decision vote response.');
  return {account, voteId, canVote, state: (['Absent', 'Yea', 'Nay'] as const)[Number(cast[0])]!, caster: cast[1], block: String(blockNumber)};
}

const challengeAbi = parseAbi([
  'function getInitializationBlock() view returns (uint256)',
  'function getChallenge(uint256) view returns (uint256 actionId,address challenger,uint64 endDate,bytes context,uint256 settlementOffer,uint8 state,bool submitterFinishedEvidence,bool challengerFinishedEvidence,uint256 disputeId,uint256 ruling)',
  'function getAction(uint256) view returns (address disputable,uint256 disputableActionId,uint256 collateralRequirementId,uint256 settingId,address submitter,bool closed,bytes context,uint256 lastChallengeId,bool lastChallengeActive)'
]);
type ChallengeLog = { actionId: bigint; challengeId: bigint; blockNumber: bigint; logIndex: number };
/** Scan a bounded window and reconcile challenge records at the selected block. */
export async function readOwnChallenges(client: Client, agreement: Address, account: Address, blockNumber: bigint, scan: (from: bigint, to: bigint) => Promise<readonly ChallengeLog[]>, options: {maxSpan?:bigint;pageSize?:bigint} = {}) {
  if (!isAddress(agreement) || !isAddress(account) || blockNumber < 0n) throw new Error('Invalid challenge account read.');
  const initialized = await client.readContract<bigint>({address:agreement,abi:challengeAbi,functionName:'getInitializationBlock',blockNumber});
  if (initialized > blockNumber) throw new Error('Invalid Agreement initialization block.');
  const maxSpan=options.maxSpan ?? 10000n,pageSize=options.pageSize ?? 2000n;
  if(maxSpan<=0n || pageSize<=0n)throw new Error('Invalid challenge history bounds.');
  const fromBlock = blockNumber - initialized >= maxSpan ? blockNumber - maxSpan + 1n : initialized;
  const logs: ChallengeLog[] = [];
  const seen = new Set<string>();
  for (let from = fromBlock; from <= blockNumber; from += pageSize) {
    const to = from + pageSize - 1n < blockNumber ? from + pageSize - 1n : blockNumber;
    const page = await scan(from, to);
    if (logs.length + page.length > 1000) throw new Error('Challenge event limit exceeded.');
    for (const log of page) {
      const key = `${log.blockNumber}:${log.logIndex}`;
      if (log.blockNumber < from || log.blockNumber > to || log.actionId < 0n || log.challengeId <= 0n || !Number.isSafeInteger(log.logIndex) || log.logIndex < 0 || seen.has(key)) throw new Error('Invalid challenge event.');
      seen.add(key); logs.push(log);
    }
  }
  const rows = [];
  for (const log of logs) {
    const challenge = await client.readContract<readonly [bigint, Address, bigint, `0x${string}`, bigint, number, boolean, boolean, bigint, bigint]>({address:agreement,abi:challengeAbi,functionName:'getChallenge',args:[log.challengeId],blockNumber});
    if (challenge[0] !== log.actionId || !isAddress(challenge[1])) throw new Error('Challenge event does not match Agreement.');
    if (challenge[1].toLowerCase() !== account.toLowerCase()) continue;
    const action = await client.readContract<readonly [Address, bigint, bigint, bigint, Address, boolean, `0x${string}`, bigint, boolean]>({address:agreement,abi:challengeAbi,functionName:'getAction',args:[log.actionId],blockNumber});
    if (!isAddress(action[0]) || !isAddress(action[4]) || !Number.isInteger(challenge[5]) || challenge[5] < 0 || challenge[5] > 5) throw new Error('Invalid Agreement action.');
    const active = action[7] === log.challengeId && action[8];
    const collateral = active ? await client.readContract<readonly [Address,bigint,bigint,bigint]>({address:agreement,abi:attributedAbi,functionName:'getCollateralRequirement',args:[action[0],action[2]],blockNumber}) : null;
    if (collateral && !isAddress(collateral[0])) throw new Error('Invalid challenge collateral token.');
    rows.push({actionId:String(log.actionId), challengeId:String(log.challengeId), app:action[0], appId:String(action[1]), submitter:action[4], state:['Waiting','Settled','Disputed','Rejected','Accepted','Voided'][challenge[5]], active, disputeId:challenge[5] >= 2 ? String(challenge[8]) : null, ...(collateral ? {collateralToken:collateral[0],collateralRaw:String(collateral[3])} : {})});
  }
  return {account, block:String(blockNumber), fromBlock:String(fromBlock), complete:fromBlock === initialized, rows};
}

const agreementFactoryAbi = parseAbi(['function stakingFactory() view returns (address)']);
const factoryAbi = parseAbi(['function getInstance(address) view returns (address)']);
const agreementStakeAbi = parseAbi(['function token() view returns (address)', 'function getLock(address,address) view returns (uint256,uint256)', 'function unlockedBalanceOf(address) view returns (uint256)', 'function getBalancesOf(address) view returns (uint256,uint256)']);
/** Read Agreement-managed lock and withdrawable pool balance without double-counting other managers. */
export async function readAgreementDeposits(client: Client, agreement: Address, account: Address, token: Address, blockNumber: bigint) {
  if (![agreement, account, token].every(value => isAddress(value))) throw new Error('Invalid Agreement deposit read.');
  const read = <T>(address: Address, abi: readonly unknown[], functionName: string, args: unknown[] = []) => client.readContract<T>({address,abi,functionName,args,blockNumber});
  const factory = await read<Address>(agreement, agreementFactoryAbi, 'stakingFactory');
  if (!isAddress(factory) || factory.toLowerCase() === zeroAddress) throw new Error('Invalid staking factory.');
  const staking = await read<Address>(factory, factoryAbi, 'getInstance', [token]);
  if (!isAddress(staking) || staking.toLowerCase() === zeroAddress) throw new Error('No staking pool for token.');
  const [actualToken, lock, claimable, balances] = await Promise.all([
    read<Address>(staking, agreementStakeAbi, 'token'),
    read<readonly [bigint,bigint]>(staking, agreementStakeAbi, 'getLock', [account,agreement]),
    read<bigint>(staking, agreementStakeAbi, 'unlockedBalanceOf', [account]),
    read<readonly [bigint,bigint]>(staking, agreementStakeAbi, 'getBalancesOf', [account])
  ]);
  if (!isAddress(actualToken) || actualToken.toLowerCase() !== token.toLowerCase() || lock[0] < 0n || claimable < 0n || balances[1] > balances[0] || claimable !== balances[0] - balances[1] || lock[0] > balances[1]) throw new Error('Inconsistent staking pool balances.');
  return {account, token:actualToken, staking, lockedRaw:String(lock[0]), claimableRaw:String(claimable), block:String(blockNumber)};
}

const attributedAbi = parseAbi(['function getCollateralRequirement(address,uint256) view returns (address,uint64,uint256,uint256)']);
/** Attribute an open Agreement action's collateral to its submitter, bound to the caller's app record. */
export async function readActionDeposit(client: Client, agreement: Address, app: Address, appId: string, actionId: string, account: Address, token: Address, blockNumber: bigint) {
  if (![agreement, app, account, token].every(value => isAddress(value)) || !/^(0|[1-9][0-9]*)$/.test(appId) || !/^[1-9][0-9]*$/.test(actionId) || BigInt(appId) >= 2n ** 256n || BigInt(actionId) >= 2n ** 256n) throw new Error('Invalid action deposit read.');
  const action = await client.readContract<readonly [Address,bigint,bigint,bigint,Address,boolean,`0x${string}`,bigint,boolean]>({address:agreement,abi:challengeAbi,functionName:'getAction',args:[BigInt(actionId)],blockNumber});
  if (!isAddress(action[0]) || !isAddress(action[4]) || action[0].toLowerCase() !== app.toLowerCase() || action[1] !== BigInt(appId)) throw new Error('Agreement action does not match app record.');
  if (action[4].toLowerCase() !== account.toLowerCase() || action[5]) return {actionId, appId, lockedRaw:'0', block:String(blockNumber)};
  const requirement = await client.readContract<readonly [Address,bigint,bigint,bigint]>({address:agreement,abi:attributedAbi,functionName:'getCollateralRequirement',args:[app,action[2]],blockNumber});
  if (!isAddress(requirement[0]) || requirement[0].toLowerCase() !== token.toLowerCase()) throw new Error('Unexpected action collateral token.');
  return {actionId, appId, lockedRaw:String(requirement[2]), block:String(blockNumber)};
}

const accountProposalAbi = parseAbi(['function proposalCounter() view returns (uint256)', 'function ABSTAIN_PROPOSAL_ID() view returns (uint256)', 'function getProposal(uint256) view returns (uint256,bool,address,uint256,uint256,uint256,uint256,uint8,address,uint256)']);
/** Scan one bounded page of proposal IDs at one block, returning only the account's submissions. */
export async function readAccountProposalPage(client:Client, voting:Address, account:Address, blockNumber:bigint, page:number, pageSize = 8) {
  if (!isAddress(voting) || !isAddress(account) || !Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 50) throw new Error('Invalid account proposal page.');
  const read = <T>(functionName:string,args:unknown[] = []) => client.readContract<T>({address:voting,abi:accountProposalAbi,functionName,args,blockNumber});
  const [counter,abstain] = await Promise.all([read<bigint>('proposalCounter'),read<bigint>('ABSTAIN_PROPOSAL_ID')]);
  const offset = BigInt(page - 1) * BigInt(pageSize), available = counter > 1n ? counter - 1n : 0n;
  const ids: bigint[] = [];
  for (let i=offset; i<available && i<offset+BigInt(pageSize); i++) {const id=counter-1n-i; if (id !== abstain && id !== 0n) ids.push(id);}
  const proposals = await Promise.allSettled(ids.map(id => read<readonly [bigint,boolean,Address,bigint,bigint,bigint,bigint,number,Address,bigint]>('getProposal',[id])));
  const rows = proposals.flatMap((result,i) => {
    if (result.status !== 'fulfilled') return [];
    const proposal = result.value;
    if (!isAddress(proposal[8])) throw new Error('Invalid proposal submitter.');
    return proposal[8].toLowerCase() === account.toLowerCase() ? [{kind:'proposals' as const,id:String(ids[i]),title:'',state:'Unknown'}] : [];
  });
  return {rows,hasNext:offset+BigInt(pageSize)<available,block:String(blockNumber),unreadable:proposals.filter(result => result.status === 'rejected').length};
}
