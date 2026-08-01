import { listProjectNames } from './project-service.js';

export async function renderProjectSummary(client) {
  const names = await listProjectNames(client);

  return `Projects (${names.length}): ${names.join(', ')}`;
}
