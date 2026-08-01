export async function loadActivityTotals(client) {
  const activities = await client.getData('/activity');

  return activities.reduce(
    (totals, activity) => ({
      events: totals.events + 1,
      durationMinutes: totals.durationMinutes + activity.durationMinutes,
    }),
    { events: 0, durationMinutes: 0 },
  );
}
