const apiPort = process.env.E2E_API_PORT ?? "3000";
const webPort = process.env.E2E_WEB_PORT ?? "3001";

export const ports = { api: apiPort, web: webPort };
export const apiUrl = `http://localhost:${apiPort}`;
export const webUrl = `http://localhost:${webPort}`;
// The API migrates this database when it starts; tests add their own accounts and never truncate.
export const databaseUrl =
  process.env.E2E_DATABASE_URL ?? "postgres://griplog:griplog@localhost:5440/griplog_test";

/** The shared demo account: the API guards it, the seeder fills it, the demo button signs in to it. */
export const demo = {
  email: "demo@griplog.dev",
  name: "Alex Demo",
  handle: "alex",
  seedToken: "e2e-only-seed-token-not-used-anywhere-else",
};
