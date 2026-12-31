// Azure Static Web Apps expects a self-contained app at .next/standalone/server.js.
// In this workspace Next.js nests it at .next/standalone/stayplugged/, with hoisted
// dependencies one level up. Flatten it and add the static assets Next leaves out.
import { cpSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const standalone = path.join(appDir, ".next", "standalone");
const nested = path.join(standalone, path.basename(appDir));

if (!existsSync(path.join(nested, "server.js"))) {
  throw new Error(`Expected ${path.join(nested, "server.js")}; run "next build" first.`);
}

// dereference: links inside the nested app are relative and would break once moved.
cpSync(nested, standalone, { recursive: true, dereference: true, force: true });
rmSync(nested, { recursive: true, force: true });

cpSync(path.join(appDir, ".next", "static"), path.join(standalone, ".next", "static"), { recursive: true });
const publicDir = path.join(appDir, "public");
if (existsSync(publicDir)) {
  cpSync(publicDir, path.join(standalone, "public"), { recursive: true });
}
