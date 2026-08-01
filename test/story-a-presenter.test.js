import assert from 'node:assert/strict';
import test from 'node:test';

import { createApiClient } from '../src/shared/api-client.js';
import { renderProjectSummary } from '../src/story-a/project-presenter.js';

test('Story A renders a project summary', async () => {
  const client = createApiClient(async () => ({
    ok: true,
    data: [
      { id: 1, name: 'Apollo' },
      { id: 2, name: 'Borealis' },
    ],
  }));

  assert.equal(
    await renderProjectSummary(client),
    'Projects (2): Apollo, Borealis',
  );
});
