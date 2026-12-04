import { rpcTransport } from './rpc-url.js';
import { createPublicClient, defineChain } from 'viem';
import { gnosis } from 'viem/chains';
const chiadoChain = defineChain({
    id: 10200,
    name: 'Chiado Testnet',
    nativeCurrency: { decimals: 18, name: 'xDAI', symbol: 'xDAI' },
    rpcUrls: { default: { http: ['https://rpc.chiadochain.net'] } }
});
const localForkChain = defineChain({
    id: 31337,
    name: 'Local Gnosis Fork',
    nativeCurrency: { decimals: 18, name: 'xDAI', symbol: 'xDAI' },
    rpcUrls: { default: { http: ['http://127.0.0.1:8545'] } }
});
function chainConfig(chainId) {
    if (chainId === 100)
        return gnosis;
    if (chainId === 10200)
        return chiadoChain;
    return localForkChain;
}
function toViemValue(value) {
    if (value === undefined || value === '')
        return undefined;
    return BigInt(value);
}
function revertReason(error) {
    if (error instanceof Error)
        return error.message;
    return 'Contract simulation reverted or failed.';
}
export function createViemChainClient(options) {
    const { rpcUrl } = options;
    const publicClient = createPublicClient({
        chain: chainConfig(options.chainId),
        transport: options.transport ?? rpcTransport(options.chainId, options.rpcUrl)
    });
    return {
        chainId: options.chainId,
        ...(rpcUrl === undefined ? {} : { rpcUrl }),
        async getChainId() {
            return publicClient.getChainId();
        },
        async getBytecode(address) {
            return publicClient.getCode({ address: address });
        },
        async readContract(request) {
            return publicClient.readContract({
                address: request.address,
                abi: request.abi,
                functionName: request.functionName,
                args: request.args ?? [],
                blockNumber: request.blockNumber
            });
        },
        async getBlockNumber() {
            return publicClient.getBlockNumber({ cacheTime: 0 });
        },
        async simulateContract(request) {
            try {
                await publicClient.simulateContract({
                    account: request.account,
                    address: request.address,
                    abi: request.abi,
                    functionName: request.functionName,
                    args: request.args ?? [],
                    value: request.value,
                    blockNumber: request.blockNumber
                });
                const gasEstimate = await publicClient.estimateContractGas({
                    account: request.account,
                    address: request.address,
                    abi: request.abi,
                    functionName: request.functionName,
                    args: request.args ?? [],
                    value: request.value,
                    blockNumber: request.blockNumber
                });
                return { status: 'success', gasEstimate };
            }
            catch (error) {
                return { status: 'revert', revertReason: revertReason(error) };
            }
        },
        async call(tx) {
            const result = await publicClient.call({
                account: tx.from,
                to: tx.to,
                data: tx.data,
                value: toViemValue(tx.value)
            });
            return (result.data ?? '0x');
        },
        async estimateGas(tx) {
            return publicClient.estimateGas({
                account: tx.from,
                to: tx.to,
                data: tx.data,
                value: toViemValue(tx.value)
            });
        }
    };
}
export function requireChainClient(client) {
    if (!client)
        throw new Error('A chain client is required.');
    return client;
}
export async function hasCode(client, address) {
    const bytecode = await client.getBytecode(address);
    return Boolean(bytecode && bytecode !== '0x');
}
