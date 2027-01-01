import { parseAbi } from 'viem';
import { validateIntent } from '../intents.js';
import { checkReader } from '../check-reader.js';
import { checkTransaction } from '../check-transaction.js';
const bondAbi = parseAbi(['function applicationBond() view returns (uint256)', 'function withdrawableBalanceOf(address) view returns (uint256)']);
/** Reconstruct each permitted prerequisite from the funded action, then check the
 * action in the simulated state left by its predecessors at one observed block. */
export async function checkFundingPlan(client, deployment, from, intent, fundingIntent, application) {
    validateIntent(intent);
    if (deployment.label !== 'test-dao')
        throw Error('Wallet groups require the test DAO.');
    const reader = checkReader(client, deployment);
    const block = await reader.latestBlock();
    const steps = [];
    const calls = [];
    let deposit;
    if (intent.kind === 'token.approve') {
        validateIntent(fundingIntent);
        if (!['keeper.stake', 'agreement.challenge', 'agreement.dispute', 'identity.deposit', 'identity.depositAndApply'].includes(fundingIntent.kind))
            throw Error('Unsupported funded action.');
        steps.push({ intent, fundingIntent });
        if (intent.amount === '0') {
            const spender = deployment.contracts[fundingIntent.kind === 'keeper.stake' ? 'KeeperCore' : fundingIntent.kind === 'identity.deposit' ? 'IdentityStakeRegistry' : fundingIntent.kind === 'identity.depositAndApply' ? 'IdentityRegistry' : 'Agreement'].address;
            const { required } = await reader.requiredApproval(fundingIntent, from, spender, block.number);
            steps.push({ intent: { ...intent, amount: String(required) }, fundingIntent });
        }
        steps.push({ intent: fundingIntent });
        deposit = fundingIntent;
    }
    else if ((intent.kind === 'identity.deposit' || intent.kind === 'identity.approveManager') && application !== undefined) {
        steps.push({ intent });
        if (intent.kind === 'identity.deposit')
            deposit = intent;
    }
    else
        throw Error('Unsupported funding sequence.');
    if (application !== undefined) {
        validateIntent(application);
        if ((deposit?.kind !== 'identity.deposit' && intent.kind !== 'identity.approveManager') || application.kind !== 'identity.apply')
            throw Error('Expected a verification application after its deposit.');
        const [bond, available, permission] = await Promise.all([
            client.readContract({ address: deployment.contracts.IdentityRegistry.address, abi: bondAbi, functionName: 'applicationBond', blockNumber: block.number }),
            client.readContract({ address: deployment.contracts.IdentityStakeRegistry.address, abi: bondAbi, functionName: 'withdrawableBalanceOf', args: [from], blockNumber: block.number }),
            reader.identityManagerAllowance ? reader.identityManagerAllowance(from, block.number) : Promise.reject(Error('Identity bond manager is unavailable.'))
        ]);
        if (permission.bond !== bond)
            throw Error('The required verification deposit changed.');
        if (deposit?.kind === 'identity.deposit' ? bond - available !== BigInt(deposit.amount) : available < bond)
            throw Error('The required verification deposit changed.');
        // The registry locks the bond through StakeRegistry.allocate, which spends a per-context
        // manager permission. Grant exactly the bond (not the shortfall, never unlimited) only when missing.
        if (intent.kind === 'identity.approveManager') {
            if (BigInt(intent.amount) !== bond || permission.allowance >= bond)
                throw Error('The required bond permission changed.');
        }
        else if (permission.allowance < bond)
            steps.push({ intent: { kind: 'identity.approveManager', amount: String(bond) } });
        steps.push({ intent: application });
    }
    for (const step of steps) {
        const scoped = checkReader(client, deployment, calls.map(({ to, data }) => ({ account: from, to, data })));
        scoped.latestBlock = async () => block;
        const checked = await checkTransaction({ ...step, from, deployment, reader: scoped, gasCap: 3000000n });
        calls.push({ intent: checked.intent, to: checked.to, data: checked.data });
    }
    return { calls, simulation: { blockNumber: String(block.number), blockHash: block.hash } };
}
