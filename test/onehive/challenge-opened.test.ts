import { expect, it } from 'vitest';
import { readChallengeOpened } from '../../src/agreement.js';

it('locates the exact challenge event within a bounded pinned range', async () => {
  const calls: bigint[] = [];
  const scan = async (from: bigint, to: bigint) => { calls.push(to); return from === 10n ? [{actionId: 2n, challengeId: 3n, blockNumber: 11n}] : []; };
  expect(await readChallengeOpened(scan, async b => { expect(b).toBe(11n); return 1700000000n; }, 2n, 3n, 10n, 12n)).toBe('2023-11-14T22:13:20.000Z');
  expect(calls).toEqual([12n]);
  expect(await readChallengeOpened(scan, async () => 0n, 2n, 3n, 0n, 10000n)).toBeNull();
  await expect(readChallengeOpened(async () => [{ actionId: 2n, challengeId: 4n, blockNumber: 11n }], async () => 0n, 2n, 3n, 10n, 12n)).rejects.toThrow();
});
