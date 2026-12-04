import { type ChainClient } from '../clients/chain.js';
import type { CheckedTransaction } from '../../check-transaction.js';
import { evaluateTxPolicy, type TxPolicyContext } from '../policy.js';
import type { ChainId, HexAddress, PolicyCheck, TxPreview } from '../schemas.js';

export function cloneTxPreview(tx: TxPreview): TxPreview {
  return JSON.parse(JSON.stringify(tx)) as TxPreview;
}

export type SelectorVerification = {
  abiLockStatus: 'match' | 'missing' | 'mismatch';
  methodSelectorKnown: boolean;
  decodedMethodMatches: boolean;
  selector?: string;
  lockedMethod?: string;
  additionalAllowlistedTargets?: HexAddress[];
};

export type SubmitPreflightResult = {
  tx: TxPreview;
  checks: PolicyCheck[];
  selector: SelectorVerification;
  activeChainId: ChainId | number;
  checked?: CheckedTransaction;
};

export async function simulateContractPreviewWithPolicy(input: {
  client: ChainClient;
  preview: TxPreview;
  abi: readonly unknown[];
  functionName: string;
  args: unknown[];
  account: HexAddress;
  policy?: Partial<TxPolicyContext>;
}): Promise<TxPreview> {
  const { client, preview, abi, functionName, args, account, policy } = input;
  const activeChainId = await client.getChainId();
  if (activeChainId !== preview.chainId) throw new Error(`RPC endpoint is connected to chain ${activeChainId}, requested ${preview.chainId}.`);
  const code = await client.getBytecode(preview.to);
  const blockNumber = await client.getBlockNumber?.();
  const simulation = await client.simulateContract({ account, address: preview.to, abi, functionName, args, ...(blockNumber !== undefined ? { blockNumber } : {}) });
  preview.simulation = simulation.status === 'success'
    ? { status: 'success', ...(simulation.gasEstimate !== undefined ? { gasEstimate: simulation.gasEstimate.toString() } : {}) }
    : { status: 'revert', ...(simulation.revertReason !== undefined ? { revertReason: simulation.revertReason } : {}) };
  preview.policy.checks = evaluateTxPolicy(preview, {
    chainId: preview.chainId,
    allowTestnetWrites: preview.chainId !== 100,
    methodSelectorKnown: true,
    targetHasCode: Boolean(code && code !== '0x'),
    abiLockStatus: 'match',
    simulationStatus: preview.simulation.status,
    ...policy
  });
  return preview;
}

export async function preflightSubmitPreview(input: { tx: TxPreview; signerMode?: 'safe' | 'walletconnect' | 'ledger' | 'dev-private-key' | 'keystore' | 'external-signer' | 'signer-daemon'; check: (tx: TxPreview) => Promise<CheckedTransaction> }): Promise<SubmitPreflightResult> {
  const verified = cloneTxPreview(input.tx);
  let selector: SelectorVerification = { abiLockStatus: 'missing', methodSelectorKnown: false, decodedMethodMatches: false };
  let checks: PolicyCheck[];
  let checked: CheckedTransaction | undefined;
  let activeChainId: number = 0;
  try {
    if (verified.chainId !== 31337 && !(verified.chainId === 100 && (input.signerMode === 'walletconnect' || input.signerMode === undefined))) throw new Error('Signing is restricted to local fork chain 31337.');
    checked = await input.check(verified);
    if (!((checked.deployment === 'local-fork' && verified.chainId === 31337) || (checked.deployment === 'test-dao' && verified.chainId === 100 && (input.signerMode === 'walletconnect' || input.signerMode === undefined))) || !verified.from || checked.from.toLowerCase() !== verified.from.toLowerCase() || checked.to.toLowerCase() !== verified.to.toLowerCase() || checked.data.toLowerCase() !== verified.data.toLowerCase() || checked.value !== verified.value) throw new Error('Shared check did not match the preview.');
    activeChainId = verified.chainId;
    verified.deployment = checked.deployment;
    verified.simulation = { status: 'success', gasEstimate: checked.simulation.gas, blockNumber: checked.simulation.blockNumber, blockHash: checked.simulation.blockHash };
    selector = { abiLockStatus: 'match', methodSelectorKnown: true, decodedMethodMatches: true, selector: checked.data.slice(0, 10), lockedMethod: checked.method };
    checks = [{ name: 'shared-transaction-check', status: 'pass', detail: `Checked ${checked.method} on ${checked.deployment} at block ${checked.simulation.blockNumber}.` }];
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Shared transaction check failed.';
    verified.simulation = { status: 'revert', revertReason: reason };
    checks = [{ name: 'shared-transaction-check', status: 'fail', detail: reason }, { name: 'abi-lock', status: 'fail', detail: 'ABI and implementation check did not complete.' }, { name: 'decoded-method', status: 'fail', detail: 'Decoded intent check did not complete.' }];
  }
  verified.policy.checks = checks;
  return { tx: verified, checks, selector, activeChainId, ...(checked ? { checked } : {}) };
}
