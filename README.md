# Honey SDK

Honey SDK provides the shared deployment checks, chain and index reads, ABI fragments, policy, unsigned actions and receipt interpretation for Honey clients. Chain transports, index endpoints, senders and deployment bindings come from the caller. The app and CLI handle configuration, user approval and transaction submission.

## Install

Use Node.js 22 or later for Node consumers. Pin a release tag with compiled exports and commit the resolved lockfile.

```sh
npm install 'git+ssh://git@github.com/1hive-llc/honey-sdk.git#v0.1.0'
```

Private tag installs require read access to the repository. A source checkout builds with `npm ci` and `npm run build`. Create Git release tags from a release-only commit containing the generated `dist/` tree so consumers can install with lifecycle scripts disabled.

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
