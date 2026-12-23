import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { runMigrations } from "../src/db/migrate";

const base = new URL(process.env.DATABASE_URL!);
const name = "griplog_migrate_race";
const admin = postgres(base.href, { max: 1, onnotice: () => {} });
const fresh = new URL(base.href);
fresh.pathname = `/${name}`;

describe("runMigrations", () => {
  beforeAll(async () => {
    await admin.unsafe(`drop database if exists ${name} with (force)`);
    await admin.unsafe(`create database ${name}`);
  });
  afterAll(async () => {
    await admin.unsafe(`drop database if exists ${name} with (force)`);
    await admin.end();
  });

  it("can start on several servers at once against an empty database", async () => {
    // Three instances cold-starting together after a deploy.
    const runs = await Promise.allSettled([
      runMigrations(fresh.href),
      runMigrations(fresh.href),
      runMigrations(fresh.href),
    ]);

    expect(runs.map((run) => run.status)).toEqual(["fulfilled", "fulfilled", "fulfilled"]);
    const check = postgres(fresh.href, { max: 1, onnotice: () => {} });
    const [row] =
      await check`select count(*)::int as tables from information_schema.tables where table_schema = 'public'`;
    await check.end();
    expect(row!.tables).toBeGreaterThan(8);
  });
});
