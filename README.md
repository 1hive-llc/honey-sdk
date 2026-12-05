# Honey SDK

Honey SDK provides the shared deployment checks, chain and index reads, ABI fragments, policy, unsigned actions and receipt interpretation for Honey clients. Chain transports, index endpoints, senders and deployment bindings come from the caller. The app and CLI handle configuration, user approval and transaction submission.

## Start here

- **See it running:** [preview.1hive.org](https://preview.1hive.org) is the Honey app on a test DAO. It uses DEMOHNY, a test token with no value. Wallets that held HNY on 28 November 2026 received some; if yours didn't, ask in the 1Hive Discord.
- **Using an agent?** Point it at this repository and have it read [`.honey`](.honey) first. It lists the commands, checks and rules for working here.
- **Found a problem or have an idea?** [Open an issue](https://github.com/1hive-llc/honey-sdk/issues/new/choose) in this repository. Bugs, confusing wording and ideas are all welcome.
- **Want to change something?** Read [CONTRIBUTING.md](CONTRIBUTING.md). A pull request merges once CI passes. Changes to CI and repository rules also need a maintainer review (see [CODEOWNERS](.github/CODEOWNERS)).

## Install

Use Node.js 22 or later for Node consumers. Pin a release tag with compiled exports and commit the resolved lockfile.

```sh
npm install 'git+https://github.com/1hive-llc/honey-sdk.git#v0.1.0'
```

A source checkout builds with `npm ci` and `npm run build`. Create Git release tags from a release-only commit containing the generated `dist/` tree so consumers can install with lifecycle scripts disabled.

## Build an unsigned intent

```ts
import { buildIntent } from '@1hive/honey-sdk/intents';

const approval = buildIntent(
  { kind: 'token.approve', funding: 'agreement.collateral', amount: '1000000000000000000' },
  { collateral: '0x1111111111111111111111111111111111111111' },
);
console.log(approval.method, approval.data);
```

For signing flows, supply a validated deployment and a fresh reader to `checkTransaction` from `@1hive/honey-sdk/check-transaction`. Check the resulting receipt with `@1hive/honey-sdk/check-receipt`. Each package subpath in [package.json](package.json) declares a JavaScript entry point and TypeScript declarations.

## Development

```sh
npm ci
npm run check
npm run build
npm pack --dry-run
npm run test:leaks
```

Tests use synthetic readers and responses. Verify a release by running `npm pack`, installing the tarball in an independent ESM project and checking runtime imports and a TypeScript import.

ABI fragments and selector locks are provisional until the canonical contract build is verified. For an ABI change, check out the pinned [Honey Protocol source](https://github.com/1hive-llc/honey-protocol) named by the relevant module or lock, compile its contracts with the compiler and settings specified for that source, and compare the generated ABI signatures, event topics and selectors to the SDK fragments and [legacy locks](references/abi-locks/gnosis-100/README.md). Use the pinned upstream source for legacy modules. Record the source revision, artifact digest and discrepancies with the update. This optional provenance check requires generated artifacts.

See the [contributor guide](.honey), [Honey standards](https://github.com/1hive-llc/honey-standards), [signer policy](docs/SIGNER_POLICY.md) and [security policy](SECURITY.md).
