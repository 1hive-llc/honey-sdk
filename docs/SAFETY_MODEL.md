# Safety model

An action builder prepares unsigned calldata. A checked transaction binds the sender, chain, target, selector and arguments to an intent and a verified deployment. Re-check mutable values and simulate immediately before the wallet receives the action. If the expected inputs changed, present the new values for confirmation.

Use the [signer policy](SIGNER_POLICY.md) for profile limits and actions that require a human wallet. The consumer owns confirmation, signature collection, submission and the mechanism that restricts key access. Treat unknown deployment, bytecode, simulation and receipt observations as failures to establish a binding.

Honey swap previews check quote age, price impact and slippage. They require an explicit recipient and default to exact approvals. Agreement and Dispute builders check conditions that can put collateral at risk.
