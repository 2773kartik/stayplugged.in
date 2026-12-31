// Creates an ADMIN user, or resets an existing user's password and role.
// Uses DATABASE_URL from the environment, otherwise from database/.env.
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
import readline from "node:readline";
import { Writable } from "node:stream";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const requireDb = createRequire(path.join(root, "database", "package.json"));
const requireApp = createRequire(path.join(root, "stayplugged", "package.json"));

const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_BYTES = 72; // bcrypt ignores anything beyond this

// Everything readline echoes goes through here, so typed passwords can be hidden.
let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const rl = readline.createInterface({
  input: process.stdin,
  output,
  terminal: Boolean(process.stdin.isTTY),
  historySize: 0,
});
rl.on("SIGINT", () => rl.close());
const lines = rl[Symbol.asyncIterator]();

async function ask(question, { secret = false } = {}) {
  process.stdout.write(question);
  hidden = secret;
  const { value, done } = await lines.next();
  hidden = false;
  if (secret) process.stdout.write("\n");
  if (done) throw new Error("\nCancelled. Nothing was changed.");
  return value;
}

async function confirm(question) {
  if ((await ask(`${question} Type "yes" to continue: `)).trim().toLowerCase() !== "yes") {
    throw new Error("Cancelled. Nothing was changed.");
  }
}

async function askPassword() {
  const password = await ask(`Password (at least ${MIN_PASSWORD_LENGTH} characters, hidden): `, { secret: true });
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`The password must be at least ${MIN_PASSWORD_LENGTH} characters. Nothing was changed.`);
  }
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
    throw new Error(`The password must be at most ${MAX_PASSWORD_BYTES} bytes. Nothing was changed.`);
  }
  if ((await ask("Repeat password: ", { secret: true })) !== password) {
    throw new Error("The passwords do not match. Nothing was changed.");
  }
  return password;
}

async function main() {
  requireDb("dotenv").config({ path: path.join(root, "database", ".env"), quiet: true });
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set, and database/.env does not define it.");

  const { Client } = requireDb("pg");
  const client = new Client({ connectionString, connectionTimeoutMillis: 15000 });
  // Report the target without its username or password.
  console.log(`Database: ${client.database} on ${client.host}`);
  await confirm("An admin account will be created there.");

  await client.connect();
  // An idle connection can drop while waiting for input; the next query reports it.
  client.on("error", () => {});
  try {
    // Login lowercases the email it is given, so store it that way.
    const email = (await ask("Email: ")).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("That is not a valid email address. Nothing was changed.");
    }

    const existing = await client.query(`SELECT "role" FROM "User" WHERE "email" = $1`, [email]);
    if (existing.rowCount) {
      await confirm(`${email} already exists (${existing.rows[0].role}). This resets the password and makes them ADMIN.`);
      const passwordHash = await requireApp("bcryptjs").hash(await askPassword(), 12);
      await client.query(
        `UPDATE "User" SET "passwordHash" = $2, "role" = 'ADMIN', "updatedAt" = now() WHERE "email" = $1`,
        [email, passwordHash],
      );
      console.log(`Updated ${email}.`);
      return;
    }

    const name = (await ask("Name: ")).trim();
    if (!name) throw new Error("A name is required. Nothing was changed.");
    const passwordHash = await requireApp("bcryptjs").hash(await askPassword(), 12);
    await client.query(
      `INSERT INTO "User" ("id", "email", "name", "role", "passwordHash", "updatedAt")
       VALUES ($1, $2, $3, 'ADMIN', $4, now())`,
      [randomUUID(), email, name, passwordHash],
    );
    console.log(`Created ADMIN ${email}.`);
  } finally {
    await client.end();
  }
}

try {
  await main();
} catch (error) {
  console.error(error.message || error.code || error);
  process.exitCode = 1;
} finally {
  rl.close();
}
