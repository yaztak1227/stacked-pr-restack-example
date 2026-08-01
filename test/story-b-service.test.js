import assert from 'node:assert/strict';
import test from 'node:test';

import { createApiClient } from '../src/shared/api-client.js';
import { loadActivityTotals } from '../src/story-b/activity-service.js';

test('Story B totals activities from the shared API client', async () => {
  const client = createApiClient(async () => ({
    ok: true,
    data: [
      { durationMinutes: 20 },
      { durationMinutes: 35 },
    ],
  }));

  assert.deepEqual(await loadActivityTotals(client), {
    events: 2,
    durationMinutes: 55,
  });
});
