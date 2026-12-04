import { identityStatusAbi } from './identity-abis.js';
import type { ChainClient } from './onehive/clients/chain.js';
import type { HexAddress } from './onehive/schemas.js';

export async function identityStatus(client: ChainClient, registry: HexAddress, account: HexAddress, block: bigint, timestamp: bigint) {
  const read = <T>(functionName: string, args: unknown[]) => client.readContract<T>({address:registry,abi:identityStatusAbi,functionName,args,blockNumber:block});
  const [id, verified, identity] = await Promise.all([read<bigint>('latestApplicationOf',[account]), read<boolean>('isVerified',[account]), read<number>('statusOf',[account])]);
  if (id === 0n) return { account, applicationId:'0', applicationStatus:'none', challengeDeadline:null, verified, identityStatus:Number(identity) };
  const app = await read<readonly [HexAddress,HexAddress,string,bigint,bigint,number,HexAddress,HexAddress,bigint,string,string,bigint]>('applications',[id]);
  if (app[0].toLowerCase() !== account.toLowerCase()) throw new Error('Identity application account mismatch');
  const statuses = ['none','pending','challenged','verified','rejected'];
  const status = Number(app[5]);
  if (!statuses[status]) throw new Error('Unknown identity application status');
  return { account, applicationId:String(id), ...(status === 2 ? { disputeId:String(app[11]), responseDeadline:String(app[8]) } : {}), applicationStatus:status === 1 && timestamp >= BigInt(app[4]) ? 'ready-to-finalize' : statuses[status], challengeDeadline:String(app[4]), verified, identityStatus:Number(identity) };
}
