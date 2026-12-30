import { describe, expect, it } from 'vitest';
import { getAddress, type Address, type Hex } from 'viem';

// Public BlockhashRNG runtime observed at 49814595, 49928303 and 49976741. Verify with real viem.
const OBSERVED_RNG_CODE = '0x60806040526004361015610011575f80fd5b5f3560e01c806314d537761461027f5780633e66a647146102625780634f7b545e146102285780635257cd90146101fe5780638da5cb5b146101d7578063910f03a6146101a35780639269e38d1461017f578063a6f9dae114610133578063b4fd72961461010b578063d2d22b52146100be5763f8413b0714610092575f80fd5b346100ba575f3660031901126100ba576001546001600160a01b031633036100ba5742600255005b5f80fd5b346100ba5760203660031901126100ba576004356001600160a01b038116908190036100ba575f546001600160a01b031633036100ba57600180546001600160a01b031916919091179055005b346100ba575f3660031901126100ba576001546040516001600160a01b039091168152602090f35b346100ba5760203660031901126100ba576004356001600160a01b038116908190036100ba575f546001600160a01b031633036100ba575f80546001600160a01b031916919091179055005b346100ba575f3660031901126100ba57602061019961036f565b6040519015158152f35b346100ba575f3660031901126100ba576001546001600160a01b031633036100ba5760206101cf6102f6565b604051908152f35b346100ba575f3660031901126100ba575f546040516001600160a01b039091168152602090f35b346100ba5760203660031901126100ba576004355f526003602052602060405f2054604051908152f35b346100ba575f3660031901126100ba5760206040517f000000000000000000000000000000000000000000000000000000000000001e8152f35b346100ba575f3660031901126100ba576020600254604051908152f35b346100ba575f3660031901126100ba5760206101cf6102ba565b919082018092116102a657565b634e487b7160e01b5f52601160045260245ffd5b60025480156102f1576102ee907f000000000000000000000000000000000000000000000000000000000000001e90610299565b90565b505f90565b60025480156102f15761032a907f000000000000000000000000000000000000000000000000000000000000001e90610299565b8042106102f157805f52600360205260405f20548061036a57505f1943014381116102a65740908161035a575090565b5f5260036020528060405f205590565b905090565b60025480156102f1576103a3907f000000000000000000000000000000000000000000000000000000000000001e90610299565b4210159056fea164736f6c634300081e000a' as Hex;
const PINNED_CODE_HASH = '0xcf54f7a2a51ee9f70c2d3f139625c701ae6fe40580e67464ff016963e252623a' as Hex;

import type { Deployment } from '../../src/deployments.js';
import { reviewedPublicCourtPin } from '../../src/web/public-court-pin.js';
import { verifiedTestDaoDrawRng, type DrawRngReader } from '../../src/web/draw-trust.js';

const a = (n: string) => `0x${n.repeat(40)}` as Address;
const h = (n: string) => `0x${n.repeat(64)}` as Hex;

const SOURCE_BLOCK = 49814595n;
const SOURCE_HASH = '0x3d9b3faeeca04c5b8b0c8f140a439588b14d3ac8e6fbe596bc07fa37f5f4a0bd' as Hex;
const FRESH_BLOCK = 49976741n;
const CORE = '0x070f9b6e36d03c670873d673f05cc4cde39cd97d' as Address;
const SORTITION = '0x3dce610a102fc385237d953f0624aee8a00b4ea2' as Address;
const RNG = '0xde6368512b66956144742461ecfa10639b12f443' as Address;
const OTHER = a('2');

const testDaoDeployment = (o: Record<string, unknown> = {}) => ({
  label: 'test-dao',
  chainId: 100,
  checkpoint: { blockNumber: SOURCE_BLOCK, blockHash: SOURCE_HASH },
  collateralSpender: a('3'),
  tokens: {},
  agreementArbitrators: [a('6')],
  contracts: { KeeperCore: { address: CORE, uupsImplementation: a('8') } },
  ...o
}) as unknown as Deployment;

type World = {
  codeAt?: Record<string, Hex | undefined>;
  moduleAt?: Record<string, Address>;
  rngAt?: Record<string, Address>;
  consumerAt?: Record<string, Address>;
  throwOn?: 'getCode' | 'keeperSortition' | 'sortitionRng' | 'rngConsumer';
  omitSortitionRng?: boolean;
  omitRngConsumer?: boolean;
};

function makeReader(w: World = {}, calls: string[] = []): DrawRngReader {
  const die = (name: string) => { if (w.throwOn === name) throw new Error(`${name} unavailable`); };
  const base: DrawRngReader = {
    getCode: async (address, block) => {
      calls.push(`code:${address.toLowerCase()}:${block}`);
      die('getCode');
      const at = w.codeAt;
      return at && String(block) in at ? at[String(block)] : OBSERVED_RNG_CODE;
    },
    keeperSortition: async block => {
      calls.push(`module:${block}`);
      die('keeperSortition');
      return w.moduleAt?.[String(block)] ?? SORTITION;
    },
    ...(w.omitSortitionRng ? {} : {
      sortitionRng: async (sortition: Address, block: bigint) => {
        calls.push(`rng:${sortition.toLowerCase()}:${block}`);
        die('sortitionRng');
        return w.rngAt?.[String(block)] ?? RNG;
      }
    }),
    ...(w.omitRngConsumer ? {} : {
      rngConsumer: async (address: Address, block: bigint) => {
        calls.push(`consumer:${address.toLowerCase()}:${block}`);
        die('rngConsumer');
        return w.consumerAt?.[String(block)] ?? SORTITION;
      }
    })
  };
  return base;
}

describe('reviewedPublicCourtPin (shared fixed internal selector)', () => {
  it('returns the frozen chain-100 pin only on exact label, chainId, KeeperCore and checkpoint match', () => {
    const pin = reviewedPublicCourtPin(testDaoDeployment());
    expect(pin).toEqual({
      label: 'test-dao',
      chainId: 100,
      keeperCore: CORE,
      checkpoint: { blockNumber: SOURCE_BLOCK, blockHash: SOURCE_HASH },
      sortitionModule: SORTITION,
      rng: RNG,
      rngCodeHash: PINNED_CODE_HASH
    });
    expect(Object.isFrozen(pin)).toBe(true);
    expect(Object.isFrozen(pin!.checkpoint)).toBe(true);
    // Case-insensitive hex matching on checksummed inputs.
    expect(reviewedPublicCourtPin(testDaoDeployment({
      checkpoint: { blockNumber: SOURCE_BLOCK, blockHash: SOURCE_HASH.toUpperCase() as Hex },
      contracts: { KeeperCore: { address: getAddress(CORE), uupsImplementation: a('8') } }
    }))).toBe(pin);
  });

  it('refuses any label, chain, core or checkpoint mismatch', () => {
    expect(reviewedPublicCourtPin(testDaoDeployment({ label: 'test-dao-fork' }))).toBeUndefined();
    expect(reviewedPublicCourtPin(testDaoDeployment({ label: 'production' }))).toBeUndefined();
    expect(reviewedPublicCourtPin(testDaoDeployment({ chainId: 31337 }))).toBeUndefined();
    expect(reviewedPublicCourtPin(testDaoDeployment({ checkpoint: undefined }))).toBeUndefined();
    expect(reviewedPublicCourtPin(testDaoDeployment({ checkpoint: { blockNumber: SOURCE_BLOCK + 1n, blockHash: SOURCE_HASH } }))).toBeUndefined();
    expect(reviewedPublicCourtPin(testDaoDeployment({ checkpoint: { blockNumber: SOURCE_BLOCK, blockHash: h('a') } }))).toBeUndefined();
    expect(reviewedPublicCourtPin(testDaoDeployment({ contracts: { KeeperCore: { address: OTHER, uupsImplementation: a('8') } } }))).toBeUndefined();
    expect(reviewedPublicCourtPin(testDaoDeployment({ contracts: {} }))).toBeUndefined();
  });
});

describe('verifiedTestDaoDrawRng (read-only, fail closed)', () => {
  it('verifies module, rng, code hash and consumer at BOTH source checkpoint and observed block', async () => {
    const calls: string[] = [];
    const result = await verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({}, calls), FRESH_BLOCK);
    expect(result).toEqual({ address: getAddress(RNG), codeHash: PINNED_CODE_HASH });
    expect(Object.isFrozen(result)).toBe(true);
    expect(calls.filter(c => c.startsWith('module:'))).toEqual([`module:${SOURCE_BLOCK}`, `module:${FRESH_BLOCK}`]);
    expect(calls.filter(c => c.startsWith('rng:'))).toEqual([`rng:${SORTITION}:${SOURCE_BLOCK}`, `rng:${SORTITION}:${FRESH_BLOCK}`]);
    expect(calls.filter(c => c.startsWith('code:'))).toEqual([`code:${RNG}:${SOURCE_BLOCK}`, `code:${RNG}:${FRESH_BLOCK}`]);
    expect(calls.filter(c => c.startsWith('consumer:'))).toEqual([`consumer:${RNG}:${SOURCE_BLOCK}`, `consumer:${RNG}:${FRESH_BLOCK}`]);
  });

  it('deduplicates reads when observedBlock equals the source checkpoint', async () => {
    const calls: string[] = [];
    await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({}, calls), SOURCE_BLOCK)).resolves.toEqual({
      address: getAddress(RNG),
      codeHash: PINNED_CODE_HASH
    });
    expect(calls.filter(c => c.startsWith('module:'))).toEqual([`module:${SOURCE_BLOCK}`]);
  });

  it('fails closed with zero reads on unpinned deployment or missing optional reader methods', async () => {
    const calls: string[] = [];
    await expect(verifiedTestDaoDrawRng(testDaoDeployment({ contracts: { KeeperCore: { address: OTHER } } }), makeReader({}, calls), FRESH_BLOCK)).resolves.toBeUndefined();
    await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({ omitSortitionRng: true }, calls), FRESH_BLOCK)).resolves.toBeUndefined();
    await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({ omitRngConsumer: true }, calls), FRESH_BLOCK)).resolves.toBeUndefined();
    await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({}, calls), SOURCE_BLOCK - 1n)).resolves.toBeUndefined();
    expect(calls).toEqual([]);
  });

  it('fails closed on altered code, module, rng or consumer at either source or observed block', async () => {
    await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({ codeAt: { [String(SOURCE_BLOCK)]: '0xdead' as Hex } }), FRESH_BLOCK)).resolves.toBeUndefined();
    await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({ codeAt: { [String(FRESH_BLOCK)]: '0xdead' as Hex } }), FRESH_BLOCK)).resolves.toBeUndefined();
    await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({ codeAt: { [String(FRESH_BLOCK)]: '0x' as Hex } }), FRESH_BLOCK)).resolves.toBeUndefined();
    await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({ codeAt: { [String(FRESH_BLOCK)]: undefined } }), FRESH_BLOCK)).resolves.toBeUndefined();
    await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({ moduleAt: { [String(SOURCE_BLOCK)]: OTHER } }), FRESH_BLOCK)).resolves.toBeUndefined();
    await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({ moduleAt: { [String(FRESH_BLOCK)]: OTHER } }), FRESH_BLOCK)).resolves.toBeUndefined();
    await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({ rngAt: { [String(SOURCE_BLOCK)]: OTHER } }), FRESH_BLOCK)).resolves.toBeUndefined();
    await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({ rngAt: { [String(FRESH_BLOCK)]: OTHER } }), FRESH_BLOCK)).resolves.toBeUndefined();
    await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({ consumerAt: { [String(SOURCE_BLOCK)]: OTHER } }), FRESH_BLOCK)).resolves.toBeUndefined();
    await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({ consumerAt: { [String(FRESH_BLOCK)]: OTHER } }), FRESH_BLOCK)).resolves.toBeUndefined();
  });

  it('fails closed on any reader error', async () => {
    for (const throwOn of ['getCode', 'keeperSortition', 'sortitionRng', 'rngConsumer'] as const) {
      await expect(verifiedTestDaoDrawRng(testDaoDeployment(), makeReader({ throwOn }), FRESH_BLOCK)).resolves.toBeUndefined();
    }
  });
});
