export async function listProjectNames(client) {
  const projects = await client.getData('/projects');

  return projects.map((project) => project.name);
}
