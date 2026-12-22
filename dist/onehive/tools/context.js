import { keccak256 } from 'viem';
import { erc20Abi } from '../../abis/erc20.js';
import { CELESTE, CHAINS, HONEYSWAP, ONEHIVE, TOKENS, referenceAddress } from '../addresses.js';
function contractAddresses() {
    return {
        ONEHIVE_DAO_KERNEL: referenceAddress('onehive', 'daoKernel', ONEHIVE.DAO_KERNEL),
        ONEHIVE_ACL: referenceAddress('onehive', 'acl', ONEHIVE.ACL),
        ONEHIVE_CONVICTION_VOTING: referenceAddress('onehive', 'convictionVoting', ONEHIVE.CONVICTION_VOTING),
        ONEHIVE_DISPUTABLE_VOTING: referenceAddress('onehive', 'disputableVoting', ONEHIVE.DISPUTABLE_VOTING),
        ONEHIVE_AGREEMENT: referenceAddress('onehive', 'agreement', ONEHIVE.AGREEMENT),
        ONEHIVE_HOOKED_TOKEN_MANAGER: referenceAddress('onehive', 'hookedTokenManager', ONEHIVE.HOOKED_TOKEN_MANAGER),
        ONEHIVE_AGENT_VAULT: referenceAddress('onehive', 'agentVault', ONEHIVE.AGENT_VAULT),
        ONEHIVE_HONEY_STAKING: referenceAddress('onehive', 'honeyStaking', ONEHIVE.HONEY_STAKING),
        ONEHIVE_PRICE_ORACLE: referenceAddress('onehive', 'priceOracle', ONEHIVE.PRICE_ORACLE),
        ONEHIVE_FEES_UPDATER: referenceAddress('onehive', 'feesUpdater', ONEHIVE.FEES_UPDATER),
        ONEHIVE_COLLATERAL_UPDATER: referenceAddress('onehive', 'collateralUpdater', ONEHIVE.COLLATERAL_UPDATER),
        HONEYSWAP_FACTORY: referenceAddress('honeyswap', 'factory', HONEYSWAP.FACTORY),
        HONEYSWAP_ROUTER: referenceAddress('honeyswap', 'router02', HONEYSWAP.ROUTER),
        CELESTE_XDAI_COURT: referenceAddress('celeste', 'court', CELESTE.COURT),
        CELESTE_XDAI_DISPUTE: referenceAddress('celeste', 'dispute', CELESTE.DISPUTE),
        CELESTE_XDAI_REGISTRY: referenceAddress('celeste', 'registry', CELESTE.REGISTRY),
        CELESTE_XDAI_TREASURY: referenceAddress('celeste', 'treasury', CELESTE.TREASURY),
        CELESTE_XDAI_SUBSCRIPTIONS: referenceAddress('celeste', 'subscriptions', CELESTE.SUBSCRIPTIONS)
    };
}
function tokenAddresses() {
    return {
        HNY: referenceAddress('tokens', 'HNY', TOKENS.HNY),
        WXDAI: referenceAddress('tokens', 'WXDAI', TOKENS.WXDAI)
    };
}
async function readTokenMetadata(client, tokenName, token, warnings, balanceOwner) {
    const [symbolResult, decimalsResult, balanceResult] = await Promise.allSettled([
        client.readContract({ address: token, abi: erc20Abi, functionName: 'symbol' }),
        client.readContract({ address: token, abi: erc20Abi, functionName: 'decimals' }),
        balanceOwner
            ? client.readContract({ address: token, abi: erc20Abi, functionName: 'balanceOf', args: [balanceOwner] })
            : Promise.resolve(undefined)
    ]);
    const metadata = {};
    if (symbolResult.status === 'fulfilled')
        metadata.symbol = symbolResult.value;
    else
        warnings.push(`Token metadata read failed for ${tokenName}.symbol: ${symbolResult.reason instanceof Error ? symbolResult.reason.message : 'unknown error'}`);
    if (decimalsResult.status === 'fulfilled')
        metadata.decimals = Number(decimalsResult.value);
    else
        warnings.push(`Token metadata read failed for ${tokenName}.decimals: ${decimalsResult.reason instanceof Error ? decimalsResult.reason.message : 'unknown error'}`);
    if (balanceResult.status === 'fulfilled' && balanceResult.value !== undefined)
        metadata.balance = balanceResult.value.toString();
    else if (balanceResult.status === 'rejected')
        warnings.push(`Token balance read failed for ${tokenName}: ${balanceResult.reason instanceof Error ? balanceResult.reason.message : 'unknown error'}`);
    return metadata;
}
async function verificationRows(client, entries, warnings) {
    return Promise.all(entries.map(async ([name, address]) => {
        try {
            const bytecode = await client.getBytecode(address);
            const hasCode = Boolean(bytecode && bytecode !== '0x');
            if (!hasCode)
                warnings.push(`Bytecode verification found no code for ${name} at ${address}.`);
            return {
                name,
                address,
                hasCode,
                ...(hasCode && bytecode ? { bytecodeHash: keccak256(bytecode) } : {})
            };
        }
        catch (error) {
            warnings.push(`Bytecode verification failed for ${name}.`);
            return { name, address, hasCode: false };
        }
    }));
}
export class WrongChainError extends Error {
    requestedChainId;
    actualChainId;
    constructor(requestedChainId, actualChainId) {
        super(`RPC endpoint is connected to chain ${actualChainId}, but onehive_context_resolve requested chain ${requestedChainId}.`);
        this.requestedChainId = requestedChainId;
        this.actualChainId = actualChainId;
    }
}
export async function resolveOneHiveContext(input, client, overrides = {}) {
    const chainId = input.chainId ?? 100;
    const chain = chainId === 100 ? CHAINS.gnosis : chainId === 10200 ? CHAINS.chiado : CHAINS.localFork;
    const contracts = { ...contractAddresses(), ...overrides.contracts };
    const tokenMap = { ...tokenAddresses(), ...overrides.tokens };
    const warnings = [
        'Address references may be stale; verify runtime bytecode before relying on mainnet write targets.',
        'Decision/Disputable Voting writes are enabled only as unsigned simulated previews with confirmation-gated Safe/WalletConnect handoff.',
        'Mainnet private-key submission remains disabled; use Safe or WalletConnect handoff only.'
    ];
    if (chainId !== client.chainId) {
        warnings.push(`Requested chain ${chainId} but injected client was configured for chain ${client.chainId}.`);
    }
    const activeChainId = await client.getChainId();
    if (activeChainId !== chainId)
        throw new WrongChainError(chainId, activeChainId);
    if (chainId === 10200) {
        warnings.push('Chiado/test mode selected; ensure environment overrides point to Chiado deployments before building transactions.');
    }
    if (chainId === 31337) {
        warnings.push('Local fork mode selected; using Gnosis mainnet addresses against the configured fork RPC. Subgraphs will not reflect fork-local transactions.');
    }
    const tokens = {
        HNY: { address: tokenMap.HNY },
        WXDAI: { address: tokenMap.WXDAI }
    };
    for (const [symbol, address] of Object.entries(tokenMap)) {
        try {
            tokens[symbol] = {
                address,
                ...(await readTokenMetadata(client, symbol, address, warnings, input.includeBalancesFor))
            };
        }
        catch (error) {
            warnings.push(`Token metadata read failed for ${symbol}.`);
        }
    }
    const verificationEntries = [
        ...Object.entries(contracts),
        ...Object.entries(tokenMap)
    ];
    const verification = input.verifyCode
        ? await verificationRows(client, verificationEntries, warnings)
        : verificationEntries.map(([name, address]) => ({ name, address }));
    if (!input.verifyCode)
        warnings.push('Bytecode verification was not requested; verification rows include addresses only.');
    return {
        chain: { id: chain.id, name: chain.name, nativeCurrency: chain.nativeCurrency },
        contracts,
        tokens,
        featureFlags: {
            disputableVotingWritesEnabled: true,
            mainnetSubmissionEnabled: false
        },
        verification,
        warnings
    };
}
