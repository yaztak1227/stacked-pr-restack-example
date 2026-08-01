import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ApiResponseError,
  createApiClient,
} from '../src/shared/api-client.js';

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
  const client = createApiClient(async () => ({
    ok: false,
    meta: { requestId: 'req-demo-42' },
  }));

  await assert.rejects(client.getData('/health'), (error) => {
    assert.ok(error instanceof ApiResponseError);
    assert.equal(error.message, 'API request failed: /health');
    assert.equal(error.path, '/health');
    assert.equal(error.requestId, 'req-demo-42');
    return true;
  });
});
