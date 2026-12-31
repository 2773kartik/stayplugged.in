# Deployment

A push to `main` touching `stayplugged/`, `database/`, the root `package.json` or
`package-lock.json`, or the workflow file runs
`.github/workflows/azure-static-web-apps-zealous-tree-01ea78b10.yml`. Pull requests are
linted and built by `.github/workflows/checks.yml`, but not previewed. To block merging on a failed check, make `checks`
a required status check in the GitHub branch settings.

## How the app is packaged

Azure deploys `stayplugged/`, but npm workspaces install most dependencies in the repo-root `node_modules`, outside
that folder. The app is therefore packaged as a self-contained Next.js standalone build.

The Azure action installs dependencies, then runs `npm run build:swa`:

1. Generate the Prisma client.
2. `next build` with `output: "standalone"`, tracing files from the repo root so hoisted packages are included.
3. `scripts/prepare-standalone.mjs` moves the nested `.next/standalone/stayplugged/` up to `.next/standalone/`,
   resolves its links, and adds `.next/static` and `public`.

The result has `server.js` at `.next/standalone/server.js`. Azure limits hybrid Next.js apps to 250 MB.
Reference: [Azure hybrid Next.js guide](https://learn.microsoft.com/en-us/azure/static-web-apps/deploy-nextjs-hybrid).

To test the package locally, run `npm run build:swa -w stayplugged`, copy `.next/standalone` **outside the repo** so
missing dependencies cannot resolve from the root, and run `node server.js` there with the variables below.

## Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Static Web App environment variables; `database/.env` locally | PostgreSQL connection |
| `AUTH_SECRET` | Static Web App environment variables; `stayplugged/.env` locally | Session encryption |
| `AZURE_STATIC_WEB_APPS_API_TOKEN_ZEALOUS_TREE_01EA78B10` | GitHub Actions secret | Deployment |

The build needs neither application variable. GitHub secrets are **not** passed to the running site; runtime values
must be set on the Static Web App itself.

PostgreSQL must accept connections from the Static Web App. Its firewall and TLS settings are not recorded in this repo.

## DNS

Cloudflare manages `stayplugged.in`. Record types and proxy settings are not recorded in this repo.

## Checklist

1. `npm run lint -w stayplugged` and `npm run build:swa -w stayplugged` pass.
2. Any new migration has been applied to production.
3. New environment variables are set in Azure.
4. Merge to `main`, watch the Action, then check `/`, `/login` and `/api/auth/session`.

## Known limits

- `next-auth` is a beta, so it is pinned to an exact version. Upgrade it deliberately and retest login.
- Azure's Next.js hybrid support is a preview feature.
