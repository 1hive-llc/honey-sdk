# Signer policy

The shared checks and profiles define the policy contract for Honey signing consumers.

## Accounts and intents

A human uses their own wallet over WalletConnect and signs each transaction. A hot key lives in the node and is restricted by its profile. The owner keeps a backup of the hot key in their own wallet. Safe and multisignature accounts are outside v1. The agent supplies an intent, not arbitrary calldata.

The supported intents are Decision voting, including as a listed principal's representative; Conviction stake, withdrawal and withdrawal of all stake on one proposal; Agreement sign, new vote or proposal, challenge, settle, dispute, evidence and close; Decision and proposal execution; exact collateral approval; and Keeper actions. Decision and proposal execution, proposal cancellation, staking all available balance, Keeper actions, Disputes case lifecycle actions, Agreement `resolve` identity actions and swaps are human-wallet only. Case lifecycle actions include `passPeriod` (opening or closing an appeal), `execute` (settling rewards) and `executeRuling` (delivering the ruling). Identity actions, transfers, unlimited approvals and arbitrary calldata are never hot-key actions. An exact approval is allowed only as part of the action it funds and to that action’s pinned spender: Conviction Voting for support, Keeper Core for human Keeper stake, the collateral spender for Agreement actions, and the identity stake registry for a human identity deposit. Keeper and identity approvals are human-wallet only. Human swaps use the pinned router and only tokens in the deployment token list; their exact router approval is part of the swap. Tokens are added by updating that list. Legacy Keeper stake and appeal approvals are exact, bound to their funded action and its pinned spender. Legacy stake data must be `0x`; nonempty payloads are refused.

## Default profiles

Profiles are configurable and deny by default. Each profile includes the preceding profile's actions. An action outside the profile or its limits goes to the human wallet; the hot key must not sign it. Confirm means the owner approves one item and one preview hash through their MCP chat, using elicitation where supported. Auto does not bypass the shared check.

| Profile | Hot-key actions and default mode |
| --- | --- |
| Observer | None. All actions go to the human wallet. |
| Voter | Decision vote as representative for a listed principal: auto. |
| Curator | Stake, withdraw or withdraw all on one Conviction proposal: auto. Funding requests above 1,000 HNY go to the human wallet. |
| Participant | Sign the pinned Agreement version, new vote or proposal, challenge, dispute, settle and evidence: confirm. Close: auto. Exact approval for an Agreement action goes to its pinned collateral spender and has that action's mode. Curator support may include an exact approval to the pinned Conviction Voting contract in the same mode as the stake. |

Default limits are 10% of hot HNY per proposal, 50% total, 20% moved per day (including both withdrawal forms), 50% collateral locked, three open proposals, two open challenges, 20 transactions per day and at most 1 xDAI of gas on the key. The Agreement text is pinned. The node is responsible for enforcing limits against live state.

## Shared check and deployment binding

The shared check fails closed. It binds the chain and target to a labelled deployment (`production`, `test-dao` or `local-fork`), compares each applicable proxy implementation from `kernel.getApp` to its pinned address, checks the relevant Agreement arbitrator against that deployment's allowed list, builds calldata from the intent and verifies selector and decoded arguments. An incomplete deployment cannot authorize signing. The local fork also retains its checkpoint hash binding. Production and test DAO are separate deployments even if they share a chain.

The check simulates from the exact sender with `eth_call`, records the block number and hash, checks a gas cap and verifies cheap expected effects where available. It must be repeated immediately before signing. After mining, receipt events must be checked against the intent. There is no code-hash pinning or second RPC. The test DAO may be bound on chain 100 only through a separately verified manifest passed to the test DAO verifier. Production remains refused.

The following intents currently rely on simulation and receipt events rather than a before/after expected-effect read:

- `agreement.evidence`.
- `legacyKeeper.activate`, `legacyKeeper.deactivate`, `legacyKeeper.commit`, `legacyKeeper.reveal`, `legacyKeeper.appeal`, `legacyKeeper.confirmAppeal` and `legacyKeeper.claimReward`.

Evidence submission does not have an inexpensive on-chain evidence counter in the pinned contracts. A delayed Keeper stake checks that a request was queued; its receipt identifies the Keeper, group and requested amount.

## CLI transition

An interactive CLI keystore counts as human signing: a person supplies the typed confirmation phrase and unlocks the keystore. It uses the shared check and may write only to the local fork. Test DAO signing uses a human wallet through WalletConnect or the app; the CLI keystore is refused there. For the local fork, the existing automated keystore and external or daemon signer modes may continue through the shared check, subject to the fixed hot-key restrictions, including human-only execution and Keeper and identity actions. Automated signing on test DAO or production must be refused until the honey-node signer enforces profiles.

## Node responsibilities

The signing consumer owns key storage, approvals, logging and pause controls. The node generates the key and shows it once on the terminal, stores the passphrase in the OS keychain, supports owner-requested rotation and allows only the owner to pause or resume. It writes one secret-free JSON-lines log entry per intent, readable by owner and agent and emitted as private events. It never retries or speeds up automatically and never falls back to the hot key. After three consecutive on-chain reverts of an action kind, a breaker stops that kind until the owner resets it.
