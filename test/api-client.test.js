import assert from 'node:assert/strict';
import test from 'node:test';

import { createApiClient } from '../src/shared/api-client.js';

test('getData unwraps a successful API envelope', async () => {
  const client = createApiClient(async (path) => ({
    ok: true,
    data: { path },
  }));

  assert.deepEqual(await client.getData('/health'), {
    path: '/health',
  });
});

test('getData rejects an unsuccessful API envelope', async () => {
  const client = createApiClient(async () => ({ ok: false }));

  await assert.rejects(
    client.getData('/health'),
    /API request failed: \/health/,
  );
});
