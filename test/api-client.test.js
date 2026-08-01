import assert from 'node:assert/strict';
import test from 'node:test';

import { createApiClient } from '../src/shared/api-client.js';

test('get returns the raw transport response on the baseline branch', async () => {
  const client = createApiClient(async (path) => ({ ok: true, path }));

  assert.deepEqual(await client.get('/health'), {
    ok: true,
    path: '/health',
  });
});
