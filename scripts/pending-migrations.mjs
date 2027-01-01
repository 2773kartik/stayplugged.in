// Lists committed migrations that DATABASE_URL has not applied yet. Read-only.
// In GitHub Actions it also sets the "pending" output to their number.
import { appendFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const databaseDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "database");
const { Client } = createRequire(path.join(databaseDir, "package.json"))("pg");

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set.");

  const client = new Client({ connectionString, connectionTimeoutMillis: 15000 });
  await client.connect();
  let rows = [];
  try {
    const { rows: found } = await client.query(`SELECT to_regclass('"_prisma_migrations"') IS NOT NULL AS "exists"`);
    if (found[0].exists) {
      ({ rows } = await client.query(
        `SELECT "migration_name" AS "name", "finished_at" IS NOT NULL AS "finished"
         FROM "_prisma_migrations" WHERE "rolled_back_at" IS NULL`,
      ));
    }
  } finally {
    await client.end();
  }

  const failed = rows.filter((row) => !row.finished).map((row) => row.name);
  if (failed.length) {
    throw new Error(`Failed migrations need "prisma migrate resolve" first: ${failed.join(", ")}`);
  }

  const applied = new Set(rows.map((row) => row.name));
  const pending = readdirSync(path.join(databaseDir, "prisma", "migrations"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !applied.has(entry.name))
    .map((entry) => entry.name)
    .sort();

  console.log(pending.length ? `Pending migrations:\n${pending.join("\n")}` : "No pending migrations.");
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `pending=${pending.length}\n`);
}

try {
  await main();
} catch (error) {
  console.error(error.message || error.code || error);
  process.exitCode = 1;
}
