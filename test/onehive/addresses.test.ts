import { describe, expect, it } from 'vitest';
import { CELESTE, HONEYSWAP, ONEHIVE, TOKENS, referenceAddress } from '../../src/onehive/addresses.js';
import { isHexAddress } from '../../src/onehive/policy.js';

describe('address constants', () => {
  it('contains valid token addresses', () => {
    for (const address of Object.values(TOKENS)) {
      expect(isHexAddress(address)).toBe(true);
    }
  });

  it('contains valid Honeyswap addresses', () => {
    for (const address of Object.values(HONEYSWAP)) {
      expect(isHexAddress(address)).toBe(true);
    }
  });

  it('contains valid 1Hive and Celeste addresses', () => {
    for (const address of [...Object.values(ONEHIVE), ...Object.values(CELESTE)]) {
      expect(isHexAddress(address)).toBe(true);
    }
  });

  it('falls back when a reference value is nullable or invalid', () => {
    const fallback = '0x4444444444444444444444444444444444444444';

    expect(referenceAddress('celeste', 'voting', fallback)).toBe(fallback);
  });
});
