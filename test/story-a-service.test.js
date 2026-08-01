import assert from 'node:assert/strict';
import test from 'node:test';

import { createApiClient } from '../src/shared/api-client.js';
import { listProjectNames } from '../src/story-a/project-service.js';

test('Story A lists project names from the shared API client', async () => {
  const client = createApiClient(async () => ({
    ok: true,
    data: [
      { id: 1, name: 'Apollo' },
      { id: 2, name: 'Borealis' },
    ],
  }));

  assert.deepEqual(await listProjectNames(client), [
    'Apollo',
    'Borealis',
  ]);
});
