import { loadActivityTotals } from './activity-service.js';

export async function renderActivityReport(client) {
  const totals = await loadActivityTotals(client);

  return `${totals.events} events / ${totals.durationMinutes} minutes`;
}
