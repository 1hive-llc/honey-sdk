import { vi } from 'vitest';

vi.stubGlobal('fetch', () => {
  throw new Error('Network access is disabled in the SDK test suite. Inject a synthetic transport.');
});
