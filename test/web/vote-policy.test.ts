import { describe, expect, it } from 'vitest';
import { VotePolicy } from '../../src/web/vote-policy.js';
import type { StandingSource } from '../../src/web/vote-policy.js';

describe('forum vote policy', () => {
  it('weights each current voter status and counts both vote directions', async () => {
    const verified = new Set(['a']);
    const standing: StandingSource = { attested: account => verified.has(account), standing: () => 'good' };
    const policy = new VotePolicy(standing, {});
    expect(await policy.score(['a', 'b'], ['c'])).toEqual({score:3, verified:1, others:2});
    verified.add('b');
    expect(await policy.score(['a', 'b'], ['c'])).toEqual({score:5, verified:2, others:1});
    const override = new VotePolicy(standing, {verified:'5', other:'2'});
    expect(await override.score(['a', 'b'], ['c'])).toEqual({score:8, verified:2, others:1});
    expect(() => new VotePolicy(standing, {other:'0'})).toThrow();
  });
});
