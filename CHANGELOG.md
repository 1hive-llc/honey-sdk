# Changelog

## 0.1.0

- Extracted shared Honey protocol reads, action builders, deployment verification, policy, checks and receipt interpretation into an ESM package.
- Published JavaScript and TypeScript declarations for SDK subpaths, including the browser amount formatter.
- Replaced implicit environment setup with caller-supplied transports, endpoints, deployment bindings and accounts. Consumer adapters own confirmation and submission.
