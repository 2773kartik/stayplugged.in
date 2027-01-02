# Deployment

Merging to `main` does not deploy. `.github/workflows/release.yml` is the only workflow that deploys, and only from a
`release/*` branch. Pull requests are checked by `.github/workflows/checks.yml`, but not previewed. To block merging on
a failed check, make `checks` a required status check in the GitHub branch settings.

## Releases

Every Friday at 20:00 IST the workflow cuts `release/YYYY-MM-DD` from `main`, builds it, checks for pending migrations,
deploys, and tags the commit `deployed/...`. It skips the week if no deployable file differs from what is live. GitHub
can start scheduled runs late.

Everything on `main` at the cut ships, so keep unfinished work unmerged or hidden.

To start one by hand, use **Actions > Release > Run workflow** on `main`:

| Task | `release` | `apply_migrations` |
| --- | --- | --- |
| Release now | empty | Tick if it has migrations |
| Continue a release that stopped for migrations | That release branch | Tick |
| Roll back | An older release branch | Leave clear |

- **Hotfix:** merge the fix to `main`, then cherry-pick it into the newest release branch by pull request. Merging that
  deploys it. Older release branches do not deploy on merge.
- **After a rollback:** revert the bad change on `main`, or the next release ships it again. A rollback does not undo
  migrations; see [database.md](database.md#migrations).

## Settings outside the repo

Azure, Cloudflare and GitHub settings take effect immediately, not with a release. Record each one under "Manual steps"
in the pull request; the release run lists them.

- **Add** a setting before merging the code that needs it.
- **Change** a value by adding a new name if the live code and the new code need different values.
- **Remove** a setting one release after the code stops using it.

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
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Static Web App environment variables | Newsletter bot check; see [newsletter.md](newsletter.md) |
| `NEWSLETTER_LINK_SECRET` | Static Web App environment variables | Signs confirm and unsubscribe links. Never change it; see [newsletter.md](newsletter.md) |
| `AZURE_EMAIL_CONNECTION_STRING` | Static Web App environment variables | Sends email; from **Keys** on the Communication Services resource |
| `EMAIL_FROM` | Static Web App environment variables | Sender, which must exist under MailFrom addresses in Azure |
| `EMAIL_REPLY_TO` | Static Web App environment variables | Optional address for replies |
| `EMAIL_REPORTS_KEY` | Static Web App environment variables | Protects the address Azure posts delivery reports to; see [newsletter.md](newsletter.md#delivery-reports) |
| `EMAIL_TRANSPORT` | Set by `npm run dev:local` only | `console` prints emails. Never set it in production |
| `AZURE_STORAGE_CONNECTION_STRING` | Static Web App environment variables | Saves uploaded images; from **Access keys** on the storage account |
| `IMAGES_URL` | Static Web App environment variables | Public address of the storage account: `https://images.stayplugged.in` |
| `IMAGE_STORAGE` | Set by `npm run dev:local` only | `local` saves images in `stayplugged/public/uploads`. Never set it in production |
| `PRODUCTION_DATABASE_URL` | GitHub Actions secret | Migrations during a release |
| `AZURE_STATIC_WEB_APPS_API_TOKEN_ZEALOUS_TREE_01EA78B10` | GitHub Actions secret | Deployment |

The build needs neither application variable. GitHub secrets are **not** passed to the running site; runtime values
must be set on the Static Web App itself.

PostgreSQL must accept connections from the Static Web App and from GitHub-hosted runners, which apply migrations. Its firewall and TLS settings are not recorded in this repo.

## DNS

Cloudflare manages `stayplugged.in`. Record types and proxy settings are not recorded in this repo, except this one:

`images.stayplugged.in` is a proxied CNAME to the Azure storage account, with a Cloud Connector rule for that hostname.
It serves the public `images` container, so keep nothing private there. Sent emails link to it, so the address must
keep working.

## Checklist

1. `npm run lint -w stayplugged` and `npm run build:swa -w stayplugged` pass.
2. Any new migration works with the code that is live now.
3. New environment variables are set in Azure.
4. After the release, check `/`, `/login` and `/api/auth/session`.

## Known limits

- `next-auth` is a beta, so it is pinned to an exact version. Upgrade it deliberately and retest login.
- Azure's Next.js hybrid support is a preview feature.
