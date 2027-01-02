// Starts a local Postgres (Prisma's built-in dev server), applies migrations, creates
// local users and starting sections, and runs the Next.js dev server. Never uses database/.env.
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
// Newsletter signup: emails are printed here unless EMAIL_TRANSPORT=azure is set, and Cloudflare's public test keys always pass.
const LOCAL_SIGNUP = {
  EMAIL_TRANSPORT: process.env.EMAIL_TRANSPORT ?? "console",
  NEWSLETTER_LINK_SECRET: "local-development-only-not-a-real-secret",
  TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
  TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
};
// Uploaded images go to stayplugged/public/uploads unless IMAGE_STORAGE=azure is set.
const LOCAL_IMAGES = { IMAGE_STORAGE: process.env.IMAGE_STORAGE ?? "local" };
const USERS = [
  { email: "admin@local.test", password: "localadmin", name: "Local Admin", role: "ADMIN" },
  { email: "editor@local.test", password: "localeditor", name: "Local Editor", role: "EDITOR" },
];
const SECTIONS = ["Technology", "Business", "Science"];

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

/** Applies migrations and returns the database URL. Restarts the database if it stops responding. */
function migrate(url) {
  for (let attempt = 1; ; attempt++) {
    const result = prisma(["migrate", "deploy"], { ...process.env, DATABASE_URL: url });
    // P1001: can't reach the server. P1017: it closed the connection.
    if (result.ok || attempt === 3 || !/P1001|P1017/.test(result.output)) {
      must("prisma migrate deploy", result);
      return url;
    }
    console.log("The local database stopped responding. Restarting it...");
    url = startDatabase();
  }
}

async function seed(url) {
  const { Client } = requireDb("pg");
  const bcrypt = requireApp("bcryptjs");
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    for (const user of USERS) {
      await client.query(
        `INSERT INTO "User" ("id", "email", "name", "role", "passwordHash", "updatedAt")
         VALUES ($1, $2, $3, $4::"Role", $5, now())
         ON CONFLICT ("email") DO UPDATE SET "passwordHash" = EXCLUDED."passwordHash"`,
        [randomUUID(), user.email, user.name, user.role, await bcrypt.hash(user.password, 10)],
      );
    }
    // Only into an empty table, so renamed sections do not come back.
    const { rows } = await client.query('SELECT 1 FROM "Section" LIMIT 1');
    if (rows.length === 0) {
      for (const [index, name] of SECTIONS.entries()) {
        await client.query(
          'INSERT INTO "Section" ("id", "name", "slug", "sortOrder") VALUES ($1, $2, $3, $4)',
          [randomUUID(), name, name.toLowerCase(), index + 1],
        );
      }
    }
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
  let url = startDatabase();

  console.log("Applying migrations...");
  must("prisma generate", prisma(["generate"], { ...process.env, DATABASE_URL: url }));
  url = migrate(url);
  const env = { ...process.env, DATABASE_URL: url };
  await seed(url);

  console.log(`\nLocal database: ${url}`);
  for (const user of USERS) console.log(`Local ${user.role.toLowerCase()} login: ${user.email} / ${user.password}`);
  console.log();

  const portFlag = process.argv.findIndex((arg) => arg === "--port" || arg === "-p");
  const port = portFlag > 0 ? process.argv[portFlag + 1] : 3000;
  app = spawn(process.execPath, [nextCli, "dev", ...process.argv.slice(2)], {
    cwd: appDir,
    env: { ...env, AUTH_SECRET: LOCAL_AUTH_SECRET, SITE_URL: `http://localhost:${port}`, ...LOCAL_SIGNUP, ...LOCAL_IMAGES },
    stdio: "inherit",
  });
  app.on("exit", (code) => shutdown(code ?? 0));
} catch (error) {
  console.error(error.message);
  shutdown(1);
}
