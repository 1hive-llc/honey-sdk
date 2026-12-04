import type { ChainId, HexAddress, PolicyCheck, TxPreview } from './schemas.js';

export type KeystorePolicyAccount = {
  label?: string;
  address: HexAddress;
  allowedChainIds: ChainId[];
  allowedTargets?: HexAddress[];
  allowedSelectors?: string[];
  allowedMethods?: string[];
  maxValueWei?: string;
  maxRisk?: TxPreview['policy']['risk'];
};

export type KeystorePolicyFile = {
  version: 1;
  accounts: KeystorePolicyAccount[];
};

const RISK_ORDER: Record<TxPreview['policy']['risk'], number> = { low: 0, medium: 1, high: 2, critical: 3 };

function normalizeSelector(selector: string | undefined): string | undefined {
  if (!selector) return undefined;
  const lower = selector.toLowerCase();
  return /^0x[a-f0-9]{8}$/.test(lower) ? lower : undefined;
}

export function evaluateKeystorePolicy(input: {
  policy: KeystorePolicyFile;
  tx: TxPreview;
  account: HexAddress;
  selector?: string;
}): PolicyCheck[] {
  const { policy, tx, account } = input;
  const selector = normalizeSelector(input.selector ?? (tx.data.length >= 10 ? tx.data.slice(0, 10) : undefined));
  const accountPolicy = policy.accounts.find((entry) => entry.address.toLowerCase() === account.toLowerCase() || (entry.label && entry.label === tx.from));
  const checks: PolicyCheck[] = [];

  checks.push({
    name: 'keystore-policy-present',
    status: accountPolicy ? 'pass' : 'fail',
    detail: accountPolicy ? 'A keystore policy matched the signing account.' : `No keystore policy matched account ${account}.`
  });
  if (!accountPolicy) return checks;

  checks.push({
    name: 'keystore-account',
    status: tx.from?.toLowerCase() === account.toLowerCase() ? 'pass' : 'fail',
    detail: tx.from?.toLowerCase() === account.toLowerCase() ? 'Keystore account matches tx.from.' : `Keystore account ${account} does not match tx.from ${tx.from ?? '(missing)'}.`
  });

  checks.push({
    name: 'keystore-chain',
    status: accountPolicy.allowedChainIds.includes(tx.chainId) ? 'pass' : 'fail',
    detail: accountPolicy.allowedChainIds.includes(tx.chainId) ? `Chain ${tx.chainId} is allowed by keystore policy.` : `Chain ${tx.chainId} is not allowed by keystore policy.`
  });

  if (accountPolicy.allowedTargets?.length) {
    const allowed = accountPolicy.allowedTargets.some((target) => target.toLowerCase() === tx.to.toLowerCase());
    checks.push({ name: 'keystore-target', status: allowed ? 'pass' : 'fail', detail: allowed ? 'Target is allowed by keystore policy.' : `Target ${tx.to} is not allowed by keystore policy.` });
  }

  if (accountPolicy.allowedSelectors?.length) {
    const allowed = Boolean(selector && accountPolicy.allowedSelectors.map((item) => item.toLowerCase()).includes(selector));
    checks.push({ name: 'keystore-selector', status: allowed ? 'pass' : 'fail', detail: allowed ? `Selector ${selector} is allowed by keystore policy.` : `Selector ${selector ?? '(missing)'} is not allowed by keystore policy.` });
  }

  if (accountPolicy.allowedMethods?.length) {
    const allowed = accountPolicy.allowedMethods.includes(tx.decoded.method) || accountPolicy.allowedMethods.includes(`${tx.decoded.contractName}.${tx.decoded.method}`);
    checks.push({ name: 'keystore-method', status: allowed ? 'pass' : 'fail', detail: allowed ? `Method ${tx.decoded.method} is allowed by keystore policy.` : `Method ${tx.decoded.method} is not allowed by keystore policy.` });
  }

  if (accountPolicy.maxValueWei !== undefined) {
    const allowed = BigInt(tx.value || '0') <= BigInt(accountPolicy.maxValueWei);
    checks.push({ name: 'keystore-value', status: allowed ? 'pass' : 'fail', detail: allowed ? `Value ${tx.value} is within keystore policy cap.` : `Value ${tx.value} exceeds keystore policy cap ${accountPolicy.maxValueWei}.` });
  }

  if (accountPolicy.maxRisk !== undefined) {
    const allowed = RISK_ORDER[tx.policy.risk] <= RISK_ORDER[accountPolicy.maxRisk];
    checks.push({ name: 'keystore-risk', status: allowed ? 'pass' : 'fail', detail: allowed ? `Risk ${tx.policy.risk} is within keystore policy cap.` : `Risk ${tx.policy.risk} exceeds keystore policy cap ${accountPolicy.maxRisk}.` });
  }

  return checks;
}
