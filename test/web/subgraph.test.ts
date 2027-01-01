import { describe, expect, it } from 'vitest';
import { indexedProposal } from '../../src/web/subgraph.js';
const addr='0x1111111111111111111111111111111111111111';
const record={title:'Synthetic proposal',link:'0x68747470733a2f2f6578616d706c652e6f7267',creator:addr,requestedAmount:'42',stable:false,beneficiary:addr,actionId:'3',createdAt:'1700000000'};
function reply(number:number, errors=false, proposal: unknown=record) {return (async()=>Response.json({data:{_meta:{block:{number},hasIndexingErrors:errors},proposal}})) as typeof fetch;}
describe('subgraph proposal metadata',()=>{
 it('returns a healthy recent record',async()=>{expect(await indexedProposal('http://127.0.0.1:1',2n,100n,reply(95))).toMatchObject({title:'Synthetic proposal',link:'https://example.org',amount:42n,actionId:3n});});
 it('falls back until a confirmed receipt block is indexed',async()=>{expect(await indexedProposal('http://127.0.0.1:1',2n,100n,reply(99),100n)).toBeNull();expect(await indexedProposal('http://127.0.0.1:1',2n,100n,reply(100),100n)).not.toBeNull();});
 it('rejects lag, future blocks and indexing errors',async()=>{for(const response of [reply(87),reply(101),reply(100,true)]) expect(await indexedProposal('http://127.0.0.1:1',2n,100n,response)).toBeNull();});
 it('rejects missing or malformed records and failures',async()=>{for(const response of [reply(100,false,null),reply(100,false,{...record,requestedAmount:'bad'}), (async()=>{throw Error('offline')}) as typeof fetch]) expect(await indexedProposal('http://127.0.0.1:1',2n,100n,response)).toBeNull();});
});

import { indexStatus } from '../../src/web/subgraph.js';
describe('index freshness',()=>{
 const now=1700000100000;
 const meta=(number:number,timestamp:number,errors=false)=>(async()=>Response.json({data:{_meta:{block:{number,timestamp},hasIndexingErrors:errors}}})) as typeof fetch;
 it('shows age only when more than twelve blocks behind',async()=>{expect(await indexStatus('http://127.0.0.1:1',100n,meta(88,1700000000),now)).toEqual({lagSeconds:null,errors:false});expect(await indexStatus('http://127.0.0.1:1',100n,meta(87,1700000000),now)).toEqual({lagSeconds:100,errors:false});});
 it('distinguishes errors and rejects invalid or unavailable metadata',async()=>{expect(await indexStatus('http://127.0.0.1:1',100n,meta(99,1700000000,true),now)).toEqual({lagSeconds:null,errors:true});expect(await indexStatus('http://127.0.0.1:1',100n,meta(101,1700000000),now)).toBeNull();expect(await indexStatus('http://127.0.0.1:1',100n,(async()=>{throw Error()}) as typeof fetch,now)).toBeNull();});
});

import { indexedSupport } from '../../src/web/subgraph.js';
describe('indexed support',()=>{
 const expected={convictionVoting:addr,decisionVoting:addr,agreement:addr,honey:addr};
 const res=(deployment=expected,number=99)=>(async()=>Response.json({data:{_meta:{block:{number},hasIndexingErrors:false},deployment,proposalSupports:[{amount:'5',proposal:{id:'2'}},{amount:'7',proposal:{id:'3'}}]}})) as typeof fetch;
 it('sums per-member support from a current, matching deployment',async()=>expect(await indexedSupport('http://127.0.0.1:1',addr,100n,expected,res())).toEqual({totalStakeRaw:'12',proposals:[{proposalId:'2',stakeRaw:'5'},{proposalId:'3',stakeRaw:'7'}]}));
 it('falls back for stale or different deployments',async()=>{expect(await indexedSupport('http://127.0.0.1:1',addr,100n,expected,res(expected,80))).toBeNull();expect(await indexedSupport('http://127.0.0.1:1',addr,100n,expected,res({...expected,honey:'0x2222222222222222222222222222222222222222'}))).toBeNull();});
});

import { indexedProposalPage } from '../../src/web/subgraph.js';
describe('indexed proposal lists',()=>{
 const expected={convictionVoting:addr,decisionVoting:addr,agreement:addr,honey:addr};
 const response=(block:number, rows:unknown[])=>(async()=>Response.json({data:{_meta:{block:{number:block},hasIndexingErrors:false},deployment:expected,proposals:rows}})) as typeof fetch;
 it('returns titles and links from a fresh matching index',async()=>{const result=await indexedProposalPage('http://127.0.0.1:1',100n,expected,1,response(99,[{id:'2',title:'Synthetic',link:'0x68747470733a2f2f6578616d706c652e6f7267',status:'Active'}]));expect(result?.rows).toEqual([{kind:'proposals',id:'2',title:'Synthetic',link:'https://example.org',state:'Active'}]);});
 it('falls back on stale or malformed list data',async()=>{expect(await indexedProposalPage('http://127.0.0.1:1',100n,expected,1,response(80,[]))).toBeNull();expect(await indexedProposalPage('http://127.0.0.1:1',100n,expected,1,response(99,[{id:'not-an-id'}]))).toBeNull();});
});

import { indexedDecision } from '../../src/web/subgraph.js';
describe('indexed Decision metadata',()=>{
 const expected={convictionVoting:addr,decisionVoting:addr,agreement:addr,honey:addr};
 const response=(number:number,decision:unknown)=>(async()=>Response.json({data:{_meta:{block:{number},hasIndexingErrors:false},deployment:expected,decision}})) as typeof fetch;
 it('returns current creation and execution history',async()=>{const d={creator:addr,context:'0x1234',executionScript:'0xabcd',executedAt:'1700000000'};expect(await indexedDecision('http://127.0.0.1:1',1n,100n,expected,response(99,d))).toMatchObject({...d,executedAt:1700000000n});});
 it('falls back for stale or malformed data',async()=>{expect(await indexedDecision('http://127.0.0.1:1',1n,100n,expected,response(70,{}))).toBeNull();expect(await indexedDecision('http://127.0.0.1:1',1n,100n,expected,response(99,{creator:addr,context:'bad'}))).toBeNull();});
});

import { indexedSupportHistory } from '../../src/web/subgraph.js';
describe('indexed support history',()=>{
 const expected={convictionVoting:addr,decisionVoting:addr,agreement:addr,honey:addr};
 const response=(events:unknown[])=>(async()=>Response.json({data:{_meta:{block:{number:100},hasIndexingErrors:false},deployment:expected,supportEvents:events}})) as typeof fetch;
 it('returns ordered event inputs for reconciliation',async()=>{const events=[{member:addr,amount:'5',direction:'Added',blockNumber:'7',logIndex:'1'}];expect(await indexedSupportHistory('http://127.0.0.1:1',2n,1n,100n,100n,expected,response(events))).toEqual([{account:addr,proposalId:2n,amount:5n,added:true,blockNumber:7n,logIndex:1}]);});
 it('rejects incomplete or malformed histories',async()=>{expect(await indexedSupportHistory('http://127.0.0.1:1',2n,1n,100n,100n,expected,response(Array(1000).fill({})))).toBeNull();expect(await indexedSupportHistory('http://127.0.0.1:1',2n,1n,100n,100n,expected,response([{member:addr,amount:'5',direction:'Added',blockNumber:'101',logIndex:'1'}]))).toBeNull();});
});

import { indexedCaseCandidates, indexedCourtEvidence, indexedCourtHistory } from '../../src/web/subgraph.js';
import { readPartyEvidence } from '../../src/web/jury.js';
describe('indexed Dispute candidates',()=>{
 const expected={convictionVoting:addr,decisionVoting:'0x2222222222222222222222222222222222222222',agreement:addr,honey:addr};
 const actions=Array.from({length:10},(_,i)=>({id:String(i+1),proposal:{id:String(i+1),title:`Synthetic ${i+1}`}}));
 const response=(challenges:unknown[],proposalActions=actions,decisionChallenges:unknown[]=[])=>(async()=>Response.json({data:{_meta:{block:{number:100},hasIndexingErrors:false},deployment:expected,challenges,proposalActions,decisionChallenges}})) as typeof fetch;
 it('uses indexed proposal challenges and defaults to Disputed only',async()=>{
  let sent='';
  const req=(async(_url,init)=>{sent=JSON.parse(String(init?.body)).query;return Response.json({data:{_meta:{block:{number:100},hasIndexingErrors:false},deployment:expected,challenges:[{id:'1',actionId:'4',app:addr}],proposalActions:[{id:'4',proposal:{id:'2',title:'Synthetic'}}],decisionChallenges:[]}});}) as typeof fetch;
  expect(await indexedCaseCandidates('http://127.0.0.1:1',100n,expected,1,req)).toMatchObject({items:[{kind:'proposals',id:'2',title:'Synthetic'}]});
  expect(sent).toContain('where:{status:"Disputed"}');
  expect(sent).toContain('decisionChallenges(first:1000)');
 });
 it('maps DecisionVoting challenges via decisionChallenges and deduplicates mixed proposals and decisions',async()=>{
  const challenges=[
   {id:'20',actionId:'100',app:expected.decisionVoting},
   {id:'19',actionId:'4',app:addr},
   {id:'18',actionId:'101',app:expected.decisionVoting},
  ];
  const decisionChallenges=[
   {id:'20',decision:{id:'0'}},
   {id:'18',decision:{id:'0'}},
  ];
  const result=await indexedCaseCandidates('http://127.0.0.1:1',100n,expected,1,response(challenges,actions,decisionChallenges),0n,undefined,{includeResolved:true});
  expect(result).toMatchObject({
   indexBlock:'100',hasNext:false,scanned:2,unknown:0,indexingErrors:false,
   items:[
    {kind:'votes',id:'0',title:'',state:'Unknown'},
    {kind:'proposals',id:'4',title:'Synthetic 4',state:'Unknown'},
   ],
  });
 });
 it('queries resolved statuses and deduplicates challenges by action and proposal before paging',async()=>{
  let sent='';
  const challenges=[
   {id:'10',actionId:'9',app:addr},
   {id:'9',actionId:'8',app:addr},
   {id:'8',actionId:'9',app:addr},
   {id:'7',actionId:'7',app:addr},
   {id:'6',actionId:'6',app:addr},
   {id:'5',actionId:'5',app:addr},
   {id:'4',actionId:'4',app:addr},
   {id:'3',actionId:'3',app:addr},
   {id:'2',actionId:'2',app:addr},
   {id:'1',actionId:'1',app:addr},
  ];
  const req=(async(_url,init)=>{sent=JSON.parse(String(init?.body)).query;return Response.json({data:{_meta:{block:{number:100},hasIndexingErrors:false},deployment:expected,challenges,proposalActions:actions,decisionChallenges:[]}});}) as typeof fetch;
  const page1=await indexedCaseCandidates('http://127.0.0.1:1',100n,expected,1,req,0n,undefined,{includeResolved:true});
  expect(sent).toContain('where:{status_in:["Disputed","Accepted","Rejected","Voided"]}');
  expect(page1).toMatchObject({indexBlock:'100',hasNext:true,scanned:8,unknown:0,indexingErrors:false});
  expect(page1?.items.map(item=>item.id)).toEqual(['9','8','7','6','5','4','3','2']);
  const page2=await indexedCaseCandidates('http://127.0.0.1:1',100n,expected,2,req,0n,undefined,{includeResolved:true});
  expect(page2).toMatchObject({indexBlock:'100',hasNext:false,scanned:1,unknown:0,indexingErrors:false});
  expect(page2?.items.map(item=>item.id)).toEqual(['1']);
 });
 it('falls back if an action, Decision challenge, or app is missing or unknown',async()=>{
  expect(await indexedCaseCandidates('http://127.0.0.1:1',100n,expected,1,response([{id:'1',actionId:'99',app:addr}]))).toBeNull();
  expect(await indexedCaseCandidates('http://127.0.0.1:1',100n,expected,1,response([{id:'1',actionId:'4',app:expected.decisionVoting}],actions,[]))).toBeNull();
  expect(await indexedCaseCandidates('http://127.0.0.1:1',100n,expected,1,response([{id:'1',actionId:'4',app:'0x3333333333333333333333333333333333333333'}]))).toBeNull();
 });
});

describe('indexed court evidence',()=>{
 const expected={convictionVoting:addr,decisionVoting:'0x2222222222222222222222222222222222222222',agreement:addr,honey:addr};
 const txHash=`0x${'ab'.repeat(32)}` as const;
 const reply=(entries:unknown[],block=100)=>(async()=>Response.json({data:{_meta:{block:{number:block},hasIndexingErrors:false},deployment:expected,courtEvidences:entries}})) as typeof fetch;
 it('returns ordered evidence entries with verified tx hashes',async()=>{
  const entries=[
   {id:`${txHash}-4`,submitter:addr,evidence:'0x68747470733a2f2f622e6f7267',blockNumber:'90',logIndex:'4',timestamp:'1700000020'},
   {id:`${txHash}-1`,submitter:addr,evidence:'0x68747470733a2f2f612e6f7267',blockNumber:'90',logIndex:'1',timestamp:'1700000010'},
  ];
  const rows=await indexedCourtEvidence('http://127.0.0.1:1',1n,50n,100n,100n,expected,reply(entries));
  expect(rows).toEqual([
   {submitter:addr,evidence:'0x68747470733a2f2f612e6f7267',transactionHash:txHash,blockNumber:90n,logIndex:1,timestamp:1700000010n},
   {submitter:addr,evidence:'0x68747470733a2f2f622e6f7267',transactionHash:txHash,blockNumber:90n,logIndex:4,timestamp:1700000020n},
  ]);
 });
 it('fails closed on mismatched id, out-of-range block, duplicates, or truncated pages',async()=>{
  const valid={id:`${txHash}-1`,submitter:addr,evidence:'0x6162',blockNumber:'90',logIndex:'1',timestamp:'1700000010'};
  expect(await indexedCourtEvidence('http://127.0.0.1:1',1n,50n,100n,100n,expected,reply([{...valid,id:`${txHash}-2`}]))).toBeNull();
  expect(await indexedCourtEvidence('http://127.0.0.1:1',1n,50n,100n,100n,expected,reply([{...valid,blockNumber:'99'}],98))).toBeNull();
  expect(await indexedCourtEvidence('http://127.0.0.1:1',1n,50n,100n,100n,expected,reply([valid,valid]))).toBeNull();
  expect(await indexedCourtEvidence('http://127.0.0.1:1',1n,50n,100n,100n,expected,reply(Array(1000).fill(valid)))).toBeNull();
 });
});

describe('indexed court history',()=>{
 const expected={convictionVoting:addr,decisionVoting:'0x2222222222222222222222222222222222222222',agreement:addr,honey:addr};
 const txHash=`0x${'cd'.repeat(32)}` as const;
 const reply=(body:{courtPeriodChanges?:unknown[];courtVotes?:unknown[];courtRewardPenalties?:unknown[]},block=100)=>
  (async()=>Response.json({data:{_meta:{block:{number:block},hasIndexingErrors:false},deployment:expected,courtPeriodChanges:body.courtPeriodChanges??[],courtVotes:body.courtVotes??[],courtRewardPenalties:body.courtRewardPenalties??[]}})) as typeof fetch;
 it('returns periods, votes, and signed rewards from one canonical response',async()=>{
  const res=await indexedCourtHistory('http://127.0.0.1:1',0n,0n,addr,50n,100n,100n,expected,reply({
   courtPeriodChanges:[{period:2,blockNumber:'70',logIndex:'3',timestamp:'1700000100'}],
   courtVotes:[{voteIds:['0','1'],choice:'2',justification:'Matches covenant',blockNumber:'75',logIndex:'5',timestamp:'1700000200'}],
   courtRewardPenalties:[
    {id:`${txHash}-7`,juror:addr,amountPnk:'-500',amountFee:'0',feeToken:addr,blockNumber:'90',logIndex:'7',timestamp:'1700000300'},
    {id:`${txHash}-8`,juror:addr,amountPnk:'250',amountFee:'100',feeToken:addr,blockNumber:'90',logIndex:'8',timestamp:'1700000300'},
   ],
  }));
  expect(res).toEqual({
   indexBlock:100n,
   periods:[{period:2,blockNumber:70n,logIndex:3,timestamp:1700000100n}],
   votes:[{voteIds:[0n,1n],choice:2n,justification:'Matches covenant',blockNumber:75n,logIndex:5,timestamp:1700000200n}],
   rewards:[
    {account:addr,amountPnk:-500n,amountFee:0n,feeToken:addr,transactionHash:txHash,blockNumber:90n,logIndex:7,timestamp:1700000300n},
    {account:addr,amountPnk:250n,amountFee:100n,feeToken:addr,transactionHash:txHash,blockNumber:90n,logIndex:8,timestamp:1700000300n},
   ],
  });
 });
 it('fails closed on invalid period, malformed reward id, or block beyond indexBlock',async()=>{
  expect(await indexedCourtHistory('http://127.0.0.1:1',0n,0n,addr,50n,100n,100n,expected,reply({courtPeriodChanges:[{period:5,blockNumber:'70',logIndex:'1',timestamp:'1700000100'}]}))).toBeNull();
  expect(await indexedCourtHistory('http://127.0.0.1:1',0n,0n,addr,50n,100n,100n,expected,reply({courtRewardPenalties:[{id:'bad',juror:addr,amountPnk:'10',amountFee:'0',feeToken:addr,blockNumber:'90',logIndex:'1',timestamp:'1700000300'}]}))).toBeNull();
  expect(await indexedCourtHistory('http://127.0.0.1:1',0n,0n,addr,50n,100n,100n,expected,reply({courtVotes:[{voteIds:['0'],choice:'1',justification:'x',blockNumber:'99',logIndex:'1',timestamp:'1700000200'}]},98))).toBeNull();
 });
});

describe('readPartyEvidence indexed path',()=>{
 const txHash=`0x${'ef'.repeat(32)}` as const;
 const profile={chainId:100 as const,honey:addr,contracts:{},evidenceFromBlock:'1000'} as never;
 it('reads indexed evidence even when deployment is more than 10,000 blocks old',async()=>{
  let rpcCalled=false;
  const result=await readPartyEvidence(profile,{
   evidence:async()=>{rpcCalled=true;return [];},
   indexedEvidence:async()=>[{args:{submitter:addr,evidence:'0x68747470733a2f2f6578616d706c652e6f7267'},transactionHash:txHash,blockNumber:250000n}],
   simulateBallot:async()=>{},
  },addr,1n,300000n);
  expect(rpcCalled).toBe(false);
  expect(result).toEqual({status:'complete',items:[{submitter:addr,uri:'https://example.org',transactionHash:txHash,block:'250000'}]});
 });
 it('falls back to RPC scan on null indexedEvidence and fails closed above 100 items',async()=>{
  const rpcResult=await readPartyEvidence(profile,{
   evidence:async()=>[{args:{submitter:addr,evidence:'0x68747470733a2f2f7270632e6f7267'},transactionHash:txHash,blockNumber:1200n}],
   indexedEvidence:async()=>null,
   simulateBallot:async()=>{},
  },addr,1n,1500n);
  expect(rpcResult).toEqual({status:'complete',items:[{submitter:addr,uri:'https://rpc.org',transactionHash:txHash,block:'1200'}]});
  const tooMany=Array.from({length:101},()=>({args:{submitter:addr as `0x${string}`,evidence:'0x61' as `0x${string}`},transactionHash:txHash,blockNumber:1200n}));
  const capped=await readPartyEvidence(profile,{
   evidence:async()=>[],
   indexedEvidence:async()=>tooMany,
   simulateBallot:async()=>{},
  },addr,1n,300000n);
  expect(capped).toEqual({status:'unavailable',items:[]});
 });
});

it('rejects a recent index from a different fork',async()=>{
 const hash='0x'+'aa'.repeat(32), response=(async()=>Response.json({data:{_meta:{block:{number:100,hash},hasIndexingErrors:false},proposal:record}})) as typeof fetch;
 expect(await indexedProposal('http://127.0.0.1:1',2n,100n,response,0n,undefined,async()=>false)).toBeNull();
 expect(await indexedProposal('http://127.0.0.1:1',2n,100n,response,0n,undefined,async()=>true)).not.toBeNull();
});

import { indexedAccountProposals } from '../../src/web/subgraph.js';
describe('indexed account proposals',()=>{
 const expected={convictionVoting:addr,decisionVoting:addr,agreement:addr,honey:addr};
 const response=(block:number)=>(async()=>Response.json({data:{_meta:{block:{number:block},hasIndexingErrors:false},deployment:expected,proposals:[{id:'3',title:'Mine',status:'Active'}]}})) as typeof fetch;
 it('returns the member page from a fresh index',async()=>expect(await indexedAccountProposals('http://127.0.0.1:1',addr,100n,expected,1,response(100))).toEqual({rows:[{kind:'proposals',id:'3',title:'Mine',state:'Active'}],hasNext:false,unreadable:0}));
 it('falls back while a confirmed receipt is not indexed',async()=>expect(await indexedAccountProposals('http://127.0.0.1:1',addr,100n,expected,1,response(99),100n)).toBeNull());
});

import { indexedChallengeEvents } from '../../src/web/subgraph.js';
describe('indexed challenge history',()=>{
 const expected={convictionVoting:addr,decisionVoting:addr,agreement:addr,honey:addr};
 const response=(entries:unknown[])=>(async()=>Response.json({data:{_meta:{block:{number:100},hasIndexingErrors:false},deployment:expected,challenges:entries}})) as typeof fetch;
 it('returns bounded events for on-chain reconciliation',async()=>expect(await indexedChallengeEvents('http://127.0.0.1:1',1n,100n,100n,expected,response([{id:'3',actionId:'2',blockNumber:'50',logIndex:'1'}]))).toEqual([{actionId:2n,challengeId:3n,blockNumber:50n,logIndex:1}]));
 it('falls back on malformed or incomplete event pages',async()=>expect(await indexedChallengeEvents('http://127.0.0.1:1',1n,100n,100n,expected,response(Array(1000).fill({})))).toBeNull());
});
