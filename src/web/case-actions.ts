import { decodeFunctionResult, encodeFunctionData, encodeFunctionResult, getAddress, zeroAddress,
  type Abi, type Address, type Hex, type ContractFunctionArgs, type ContractFunctionName, type ContractFunctionReturnType } from 'viem';
import { coreAbi, adapterAbi, classicAbi } from '../kleros-abis.js';
import { agreementAbi, agreementChallengeStates, agreementResolutionAbi } from '../abis/agreement.js';
import { convictionVotingAbi } from '../abis/convictionVoting.js';
import { QueryFailure, validAddress, validId, type Profile } from './profile.js';
import type { StakeDeps } from './stake.js';

export type CaseAction = 'open-appeal' | 'close-appeal' | 'settle-rewards' | 'deliver-ruling' | 'resolve';
export type CaseActionQuote = { id:string; account:Address; atBlockHash?: Hex };
export type CaseActionPreview = CaseActionQuote & { action:CaseAction; blockHash?: string | undefined };

/** Local-only, block-pinned case actions. Contract targets and dispute IDs come from the bound proposal. */
export async function queryCaseActions(p:Profile, input:CaseActionQuote | CaseActionPreview, rpc:StakeDeps) {
  if (!p.jurySimulation || (p.chainId !== 31337 && !p.verifiedTestDao) || !p.adapter || !p.stake || !p.contracts.agreement ||
      !p.contracts.conviction || !validAddress(input.account) || !validId(input.id)) throw new QueryFailure('case-action-not-ready');
  const preview = 'action' in input;
  if (await rpc.chain() !== p.chainId) throw new QueryFailure('wrong-chain');
  let block;
  try { block = input.atBlockHash ? await rpc.blockByHash?.(input.atBlockHash) : await rpc.block(); } catch { throw new QueryFailure('unavailable'); }
  if (!block || (input.atBlockHash && block.hash?.toLowerCase() !== input.atBlockHash.toLowerCase())) throw new QueryFailure('unavailable');
  const {hash,number} = block;
  if (!hash || number === null) throw new QueryFailure('unavailable');
  async function read<const A extends Abi, F extends ContractFunctionName<A,'view'>>(to:Address, abi:A, functionName:F,
    ...args:ContractFunctionArgs<A,'view',F> & readonly unknown[]) {
    const binding = {abi:abi as Abi,functionName:functionName as string};
    try {
      const bytes = await rpc.call({to,data:encodeFunctionData({...binding,args})},hash!);
      const value = decodeFunctionResult({...binding,data:bytes});
      if (encodeFunctionResult({...binding,result:value}).toLowerCase() !== bytes.toLowerCase()) throw Error();
      return value as ContractFunctionReturnType<A,'view',F>;
    } catch { throw new QueryFailure('unavailable'); }
  }
  const account = getAddress(input.account), proposal = getAddress(p.contracts.conviction);
  const agreement = getAddress(p.contracts.agreement), adapter = getAddress(p.adapter), core = getAddress(p.stake.core);
  const proposalId = BigInt(input.id);
  const actionId = (await read(proposal,convictionVotingAbi,'getProposal',proposalId))[6];
  if (!actionId) throw new QueryFailure('case-action-not-ready');
  const [linkedApp, linkedId, , setting, submitter, closed, , challengeId, active] = await read(agreement,agreementAbi,'getAction',actionId);
  if (linkedApp !== proposal || linkedId !== proposalId || !challengeId || submitter === zeroAddress ||
      (await read(agreement,agreementResolutionAbi,'getSetting',setting))[0] !== adapter) throw new QueryFailure('case-action-not-ready');
  const [linkedAction,,,,,state,,,localId,agreementRuling] = await read(agreement,agreementAbi,'getChallenge',challengeId);
  const disputed = agreementChallengeStates[state] === 'Disputed' && !closed && active;
  if (linkedAction !== actionId || (!disputed && !['Rejected', 'Accepted', 'Voided'].includes(agreementChallengeStates[state] ?? ''))) throw new QueryFailure('case-action-not-ready');
  const [adapterCore,adapterAgreement,adapterHoney,mapped] = await Promise.all([
    read(adapter,adapterAbi,'core'), read(adapter,adapterAbi,'agreement'), read(adapter,adapterAbi,'honey'), read(adapter,adapterAbi,'disputes',localId)
  ]);
  if (adapterCore !== core || adapterAgreement !== agreement || adapterHoney !== p.honey || !mapped[2]) throw new QueryFailure('case-action-not-ready');
  const coreId = mapped[0];
  if (await read(adapter,adapterAbi,'agreementDisputeByCore',coreId) !== localId) throw new QueryFailure('case-action-not-ready');
  const [dispute, rounds, coreHoney] = await Promise.all([read(core,coreAbi,'disputes',coreId), read(core,coreAbi,'getNumberOfRounds',coreId), read(core,coreAbi,'pinakion')]);
  if (rounds !== 1n || coreHoney !== p.honey || dispute[1] !== adapter) throw new QueryFailure('case-action-not-ready');
  const round = await read(core,coreAbi,'getRoundInfo',coreId,0n);
  if (round.nbVotes !== 3n) throw new QueryFailure('case-action-not-ready');
  const period = dispute[2], ruled = dispute[3];
  if (ruled !== mapped[3]) throw new QueryFailure('case-action-not-ready');
  if (ruled) {
    const [ruling] = await read(core,coreAbi,'currentRuling',coreId);
    if (ruling > 2n || mapped[1] !== ruling + 2n) throw new QueryFailure('case-action-not-ready');
  }
  if (!disputed && (active || !ruled || agreementRuling !== mapped[1] || (state === 3 && agreementRuling !== 4n) || (state === 4 && agreementRuling !== 3n) || (state === 5 && agreementRuling !== 2n))) throw new QueryFailure('case-action-not-ready');
  const actions:CaseAction[] = [];
  if (disputed && !ruled && period === 2) actions.push('open-appeal');
  if (disputed && !ruled && period === 3) actions.push('close-appeal');
  if (period === 4) {
    const kit = await read(core,coreAbi,'disputeKits',round.disputeKitID);
    if (kit === zeroAddress) throw new QueryFailure('case-action-not-ready');
    const coherent = await read(kit,classicAbi,'getCoherentCount',coreId,0n);
    const drawn = BigInt(round.drawnJurors.length);
    const end = coherent === 0n ? drawn : drawn * 2n;
    if (round.repartitions < end) actions.push('settle-rewards');
  }
  if (disputed && !ruled && period === 4) actions.push('deliver-ruling');
  if (disputed && ruled && mapped[3]) actions.push('resolve');
  const quote = {id:input.id,actionId:String(actionId),account,block:String(number),blockHash:hash,coreId:String(coreId),localId:String(localId),period,actions};
  if (!preview) return quote;
  if (!actions.includes(input.action)) throw new QueryFailure('case-action-not-ready');
  const to = input.action === 'resolve' ? agreement : core;
  const data = (input.action === 'open-appeal' || input.action === 'close-appeal') ? encodeFunctionData({abi:coreAbi,functionName:'passPeriod',args:[coreId]}) :
    input.action === 'settle-rewards' ? encodeFunctionData({abi:coreAbi,functionName:'execute',args:[coreId,0n,7n]}) :
    input.action === 'deliver-ruling' ? encodeFunctionData({abi:coreAbi,functionName:'executeRuling',args:[coreId]}) :
    encodeFunctionData({abi:agreementResolutionAbi,functionName:'resolve',args:[localId]});
  try { if (await rpc.call({to,from:account,data},hash) !== '0x') throw Error(); }
  catch { throw new QueryFailure('simulation'); }
  return {...quote,action:input.action,tx:{chainId:p.chainId,from:account,to,data,value:'0'},submitted:false as const};
}
