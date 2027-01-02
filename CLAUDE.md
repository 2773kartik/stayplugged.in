# StayPlugged

Newsletter and publishing platform for Indian readers (stayplugged.in). Articles are written by people for now.
AI workflows are deferred and may be dropped: **do not build or scaffold them unless the user asks**.

Editorial rule: **editors submit articles for review; only admins publish.**

Code is the source of truth. `Readme.md` is the product brief and describes some things that do not exist yet;
[docs/roadmap.md](docs/roadmap.md) says what is actually built.

## Layout (npm workspaces)

| Path | What it is |
| --- | --- |
| `stayplugged/` | Next.js 16 App Router app. The only deployed unit. Not at the repo root. |
| `database/` | `@stayplugged/database`: Prisma 7 schema, migrations, shared client |
| `workflows/` | AI pipelines. **Deferred, may be dropped; the directory does not exist** |
| `docs/` | Detailed specs, linked below |

## Stack

TypeScript (strict), React 19, Tailwind CSS 4, shadcn-style components, Auth.js v5 beta (credentials + JWT),
Prisma 7 with `@prisma/adapter-pg`, Azure PostgreSQL Flexible Server, Azure Static Web Apps, Cloudflare DNS.

## Commands

```bash
npm install                        # from the repo root; installs every workspace
npm run dev:local                  # local Postgres + migrations + test users + app; use this for development
npm run create-admin               # interactive; writes to the database in database/.env. The user runs this
npm run generate -w database       # generate the Prisma client; required before a build
npm run dev -w stayplugged         # app only, against whatever database/.env points to (may be the Azure database)
npm run lint -w stayplugged
npm test -w stayplugged            # unit tests: lib/*.test.mjs, Node's built-in runner
npm run build -w stayplugged       # compile + type-check
npm run build:swa -w stayplugged   # exactly what the Azure deployment runs
```

Tests cover article permissions, the editor's formatting buttons, image checks and cropping, issue emails, sending failures, delivery reports, IP parsing, signed links and the Azure requests only. Merging to `main` does not deploy. Production deploys only from
`release/*` branches, cut every Friday at 20:00 IST; see [docs/deployment.md](docs/deployment.md).

## Rules

- Database access goes only through `import { prisma } from "@stayplugged/database"`. Never create another `PrismaClient`.
- Schema changes need a migration. Do not run migrations against a shared database without explicit approval.
- Validate untrusted input at the boundary (server actions, route handlers, workflow inputs).
- Secrets live in environment variables. Never print, commit or document their values.
- Check authorization on the server in every admin page, action and route handler.
- Explain why before adding a dependency. No new infrastructure without a concrete requirement.
- Prefer small, focused changes. Do not rewrite working code for style.
- When behaviour changes, update the matching doc and `docs/roadmap.md` in the same change.

## Read before working on

- System boundaries: [docs/architecture.md](docs/architecture.md)
- Schema, Prisma: [docs/database.md](docs/database.md)
- Login, sessions, roles: [docs/authentication.md](docs/authentication.md)
- CI, Azure, env vars: [docs/deployment.md](docs/deployment.md)
- Newsletter signup and unsubscribe: [docs/newsletter.md](docs/newsletter.md)
- AI pipelines (deferred): [docs/workflows.md](docs/workflows.md)
- Status and open decisions: [docs/roadmap.md](docs/roadmap.md)
