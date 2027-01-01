# Changelog

## 0.7.0

- Extended `indexedCaseCandidates` (`web/subgraph`) to query `decisionChallenges` alongside `proposalActions`, mapping `DecisionVoting` disputes to `{ kind: 'votes', id, title: '', state: 'Unknown' }` with action and entity deduplication and fail-closed validation.
- Added `indexedCourtEvidence` (`web/subgraph`) and optional `JuryDeps.indexedEvidence` (`web/jury`) so `readPartyEvidence` serves canonical-verified indexed evidence past the 10,000-block RPC scan limit while keeping the bounded RPC fallback intact.
- Added `indexedCourtHistory` (`web/subgraph`) for single-query canonical-verified reads of `courtPeriodChanges`, `courtVotes`, and signed `courtRewardPenalties` (`amountPnk` int256).

## 0.6.0

- Pinned `honey-protocol` `abi/v0.3.0` (`97c6eb92dde48e893c8c7b0872910b585df15007`) surfaces for `OptimisticIdentityRegistry` (`depositAndApply`, `receiveApproval`, v0.3.0 custom errors), `StakeRegistry` (`depositAndAllocate`), and `KlerosAgreementAdapter` (`AUTO_RESOLVE_GAS_RESERVE` in `adapterAbi`, events in `adapterEventsAbi`).
- Added `identity.approveAndApply` (MiniMe `approveAndCall`), `identity.depositAndApply`, and `token.approve(funding: 'identity.depositAndApply')` intents, preflight guards, simulation checks, funding-plan support, preview labels, and dual-log receipt checks (`ApplicationSubmitted` + `Deposited`).
- Added backwards-compatible read-only v0.3.0 capability probing in `identityFlow` (`singleTxApplySupported`, `approveAndCallSupported`, `registryAllowance`) with zero extra v0.3.0 calls or registry allowance reads on v0.2.0 deployments.
- Exported `parseAgreementAutoResolve` and included optional `agreementAutoResolve` on `case.deliverRuling` `WebReceiptResult` when `AgreementAutoResolved` (paired with `Agreement.Ruled`) or `AgreementAutoResolveFailed` is emitted.

## 0.5.0

- Added optional `options?: { includeResolved?: boolean }` argument to `indexedCaseCandidates` (`web/subgraph`) to query resolved Proposal challenges (`status_in: ["Disputed", "Accepted", "Rejected", "Voided"]`) without reindexing.
- Deduplicated `indexedCaseCandidates` results by `actionId` and mapped `proposal.id` before pagination while keeping the default `status: "Disputed"` filter and fail-closed DecisionVoting fallback intact.

## 0.4.0

- Exposed `maxStakePerJurorRaw` and `maxTotalStakedRaw` from `readKeeperGroup` (`web/keeper`) and `maxStakePerJurorRaw`, `maxTotalStakedRaw`, and `totalStakedRaw` from `queryStake` (`web/stake`).
- Mapped explicit `CourtError` stake failures (`stake-juror-cap`, `stake-total-cap`, `stake-paused`, `stake-court-limit`) in `QueryFailure` instead of collapsing them into generic `stake-not-ready`.

## 0.3.0

- Enabled full court progression checks (`court.passPhase` for phases `0`, `1` and `2`, `case.draw`, and `case.startVoting`) and receipt verification on the reviewed chain-100 `test-dao` court pin via server-side `publicCourt: 'web'` opt-in.
- Added read-only `@1hive/honey-sdk/web/draw-trust` (`verifiedTestDaoDrawRng`) and scoped `viem -> ws@8.23.4` override.

## 0.2.0

- Identity bond grants and web receipt checks verify the registry implementation when pinned. The web action uses the shared intent builder and refuses unlimited grants even if the configured bond is the maximum uint256.
- Added the `identity.approveManager` action: `StakeRegistry.approveManager(IDENTITY_BOND, IdentityRegistry, applicationBond)`, derived from honey-protocol `e4601d2795549edfefb75473452025e182ddb4e8` `abi/v0.2.0/StakeRegistry.json` (selectors `0xe7768c49`, `0x8b522725`, `0xadbcdcf7`). It grants a permission, not a payment; the total deposit is unchanged.
- `checkFundingPlan` inserts the permission after the deposit and before `identity.apply` when the identity-bond manager allowance is below the bond, sets the exact bond (never the difference or unlimited), skips it when sufficient, and accepts `identity.approveManager` + `identity.apply` when the deposit already covers the bond.
- `checkTransaction` refuses the permission unless the `IDENTITY_BOND` context manager is the verified IdentityRegistry, the amount equals the current bond and the current allowance is short; simulation re-reads `managerAllowance`. `checkReceipt` requires the matching `ManagerApproved` event.
- Web `identityFlow` reports `managerAllowance`/`managerPermissionNeeded`, adds `approve-manager`, and refuses `apply` (`identity-not-ready`) when the permission is missing or the ledger has no identity-bond manager.

## 0.1.0

- Extracted shared Honey protocol reads, action builders, deployment verification, policy, checks and receipt interpretation into an ESM package.
- Published JavaScript and TypeScript declarations for SDK subpaths, including the browser amount formatter.
- Replaced implicit environment setup with caller-supplied transports, endpoints, deployment bindings and accounts. Consumer adapters own confirmation and submission.
