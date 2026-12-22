import { encodeFunctionData, getAbiItem, zeroAddress } from 'viem';
import { buildTxPreview } from '../onehive/clients/tx.js';
import { coreAbi, sortitionAbi } from '../kleros-abis.js';
import { requireThat } from './snapshot.js';
export function sortitionAddress(s, r) {
    const module = s.read(coreAbi, r.core, 'sortitionModule', []);
    requireThat(module !== zeroAddress && s.read(sortitionAbi, module, 'core', []) === r.core, 'Sortition module and Core linkage mismatch.');
    return module;
}
export function preview(r, contractName, to, abi, method, args, humanSummary) {
    const item = getAbiItem({ abi: abi, name: method });
    requireThat(item?.type === 'function' && item.stateMutability === 'nonpayable', 'Unsupported method.');
    const decodedArgs = Object.fromEntries(item.inputs.map((p, i) => [p.name, args[i]]));
    const data = encodeFunctionData({ abi: [item], functionName: item.name, args: args });
    return buildTxPreview({
        chainId: r.chainId, from: r.from, to, data, contractName, method,
        args: JSON.parse(JSON.stringify(decodedArgs, (_, v) => typeof v === 'bigint' ? v.toString() : v)),
        humanSummary, risk: r.command === 'resolve' ? 'critical' : 'high',
        checks: [
            { name: 'abi-lock', status: 'fail', detail: 'Offline candidate preview. Deployment and implementation unverified.' },
            { name: 'simulation', status: 'fail', detail: 'No transaction simulation in offline replay.' }
        ]
    });
}
