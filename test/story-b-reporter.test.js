import assert from 'node:assert/strict';
import test from 'node:test';

import { createApiClient } from '../src/shared/api-client.js';
import { renderActivityReport } from '../src/story-b/activity-reporter.js';

test('Story B renders an activity report', async () => {
  const client = createApiClient(async () => ({
    ok: true,
    data: [
      { durationMinutes: 20 },
      { durationMinutes: 35 },
    ],
  }));

  assert.equal(
    await renderActivityReport(client),
    '2 events / 55 minutes',
  );
});
