// Starts a local Postgres (Prisma's built-in dev server), applies migrations, creates
// a local admin user and runs the Next.js dev server. Never uses database/.env.
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const databaseDir = path.join(root, "database");
const appDir = path.join(root, "stayplugged");
const requireDb = createRequire(path.join(databaseDir, "package.json"));
const requireApp = createRequire(path.join(appDir, "package.json"));
const prismaCli = requireDb.resolve("prisma/build/index.js");
const nextCli = requireApp.resolve("next/dist/bin/next");

const SERVER = process.env.LOCAL_DB_NAME ?? "stayplugged";
// Fixed so restarts keep you signed in. Only ever used by this script.
const LOCAL_AUTH_SECRET = "local-development-only-not-a-real-secret";
const ADMIN = { email: "admin@local.test", password: "localadmin", name: "Local Admin" };

function prisma(args, env = process.env) {
  const result = spawnSync(process.execPath, [prismaCli, ...args], {
    cwd: databaseDir,
    env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return { ok: result.status === 0, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

function must(step, result) {
  if (!result.ok) throw new Error(`${step} failed:\n${result.output}`);
  return result.output;
}

function startDatabase() {
  // Stop a server left over from an interrupted run; its data is kept.
  prisma(["dev", "stop", SERVER]);
  const output = must("Starting the local database", prisma(["dev", "--detach", "--name", SERVER]));
  const url = output.match(/postgres(?:ql)?:\/\/[^\s"'\u001b]+/)?.[0];
  if (!url || !["localhost", "127.0.0.1"].includes(new URL(url).hostname)) {
    throw new Error(`Prisma did not report a local database URL:\n${output}`);
  }
  return url;
}

async function ensureAdmin(url) {
  const { Client } = requireDb("pg");
  const bcrypt = requireApp("bcryptjs");
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(
      `INSERT INTO "User" ("id", "email", "name", "role", "passwordHash", "updatedAt")
       VALUES ($1, $2, $3, 'ADMIN', $4, now())
       ON CONFLICT ("email") DO UPDATE SET "passwordHash" = EXCLUDED."passwordHash"`,
      [randomUUID(), ADMIN.email, ADMIN.name, await bcrypt.hash(ADMIN.password, 10)],
    );
  } finally {
    await client.end();
  }
}

let started = false;
let app;
function shutdown(code) {
  if (started) {
    started = false;
    console.log("\nStopping the local database (data is kept)...");
    prisma(["dev", "stop", SERVER]);
  }
  process.exit(code);
}
// Ctrl+C also reaches Next.js; wait for it to exit, then stop the database.
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    if (app) app.kill(signal);
    else shutdown(1);
  });
}

try {
  console.log("Starting the local database...");
  started = true;
  const url = startDatabase();
  const env = { ...process.env, DATABASE_URL: url };

  console.log("Applying migrations...");
  must("prisma generate", prisma(["generate"], env));
  must("prisma migrate deploy", prisma(["migrate", "deploy"], env));
  await ensureAdmin(url);

  console.log(`\nLocal database: ${url}`);
  console.log(`Local login:    ${ADMIN.email} / ${ADMIN.password}\n`);

  app = spawn(process.execPath, [nextCli, "dev", ...process.argv.slice(2)], {
    cwd: appDir,
    env: { ...env, AUTH_SECRET: LOCAL_AUTH_SECRET },
    stdio: "inherit",
  });
  app.on("exit", (code) => shutdown(code ?? 0));
} catch (error) {
  console.error(error.message);
  shutdown(1);
}
