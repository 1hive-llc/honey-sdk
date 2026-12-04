import { parseAbi, parseUnits } from 'viem';
import { readAgreementDeposits } from '../../account.js';
import { buildIntent } from '../../intents.js';
import type { ChainClient } from '../clients/chain.js';
import { buildTxPreview } from '../clients/tx.js';
import { evaluateTxPolicy } from '../policy.js';
import { fail, ok, type ChainId, type HexAddress } from '../schemas.js';

export type AgreementRetrieveInput = {from:HexAddress; amountHny:string; chainId?:ChainId};
export async function buildAgreementRetrievePreview(input: AgreementRetrieveInput, client: ChainClient, addresses: { agreement: HexAddress; token: HexAddress }) {
  try {
    const chainId = input.chainId ?? 100;
    if (await client.getChainId() !== chainId || !client.getBlockNumber) throw new Error('Chain or block unavailable.');
    const blockNumber = await client.getBlockNumber();
    const token = addresses.token;
    const deposit = await readAgreementDeposits(client,addresses.agreement,input.from,token,blockNumber);
    if (!/^(0|[1-9]\d*)(\.\d{1,18})?$/.test(input.amountHny)) throw new Error('Enter a positive HNY amount with at most 18 decimals.');
    const metadataAbi = parseAbi(['function decimals() view returns (uint8)']);
    if (await client.readContract<number>({address:token,abi:metadataAbi,functionName:'decimals',blockNumber}) !== 18) throw new Error('The staking token does not use 18 decimals.');
    const amount = parseUnits(input.amountHny,18);
    if (amount <= 0n || amount > BigInt(deposit.claimableRaw)) throw new Error('Amount exceeds the unlocked staking balance.');
    const built = buildIntent({kind:'agreement.retrieve',amount:String(amount)},{});
    const abi = parseAbi(['function unstake(uint256,bytes)']);
    const preview = buildTxPreview({chainId,from:input.from,to:deposit.staking,data:built.data,contractName:'AgreementStaking',method:'unstake',args:{amountWei:String(amount)},humanSummary:`Retrieve ${input.amountHny} HNY from staking.`,risk:'medium'});
    const [code, simulation] = await Promise.all([client.getBytecode(deposit.staking),client.simulateContract({account:input.from,address:deposit.staking,abi,functionName:'unstake',args:[amount,'0x'],blockNumber})]);
    preview.simulation = simulation.status === 'success' ? {status:'success',...(simulation.gasEstimate === undefined ? {} : {gasEstimate:String(simulation.gasEstimate)})} : {status:'revert'};
    preview.policy.checks = evaluateTxPolicy(preview,{chainId,allowTestnetWrites:chainId !== 100,methodSelectorKnown:true,targetHasCode:!!code && code !== '0x',abiLockStatus:'match',simulationStatus:preview.simulation.status});
    return simulation.status === 'success' ? ok(preview) : fail('simulation_reverted','Retrieval simulation reverted.',preview,false);
  } catch (error) { return fail('retrieve_preview_failed',error instanceof Error ? error.message : 'Retrieval preview failed.',undefined,false); }
}
