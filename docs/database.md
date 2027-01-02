# Database

PostgreSQL through Prisma 7. Schema: `database/prisma/schema.prisma`. IDs are `cuid()` strings.

## Models

| Model | Purpose | Notes |
| --- | --- | --- |
| `User` | Admin/editor accounts | Unique `email`; `role`; `passwordHash` |
| `RateLimitHit` | Counted attempts, for login and signup limits | Hashed `key`; rows are deleted after `expiresAt` |
| `Subscriber` | Newsletter recipients; send only to `SUBSCRIBED` | `status`, `source`, `verifiedAt`, `unsubscribedAt` |
| `EmailLog` | Every email sent or refused, kept 90 days | `kind`, `error` (null if accepted), `messageId`, `report`, `subscriberId` |
| `Section` | Content category | Unique `slug`; `sortOrder` |
| `Tag` / `ArticleTag` | Tags, many-to-many | Join rows cascade on delete |
| `Image` | Every uploaded image | `Article.coverImage` uses `alt`, `credit` and `smallUrl`. Images inside the text keep their description and credit in the Markdown |
| `Article` | Content | Requires author and section; indexed on `status`, `publishedAt`, `sectionId` |
| `ArticleRevision` | `contentMd` history with editor | A full copy per text change; title and summary are not kept. Cascades with article |
| `NewsletterIssue` / `NewsletterArticle` | Issue and its ordered articles | `introMd`; `displayOrder` and `format` for each article; join cascades |
| `NewsletterDelivery` | One reader of an issue being sent | Unique per issue and reader; `status`, `attempts`, `retryAt`, `error`, `messageId`, `report`; cascades with both |
| `NewsletterBatch` | Results of each batch of an issue | Cascades with the issue |
| `Source` | Discovery source | Optional `rssUrl`; `active` |
| `DiscoveredArticle` | Candidate item | Unique `hash` for deduplication; optional link to resulting `Article` |
| `GeneratedImage` | AI image and prompt | Belongs to an article; not linked to `Image` |

Enums: `Role` (ADMIN, EDITOR), `SubscriberStatus` (PENDING, SUBSCRIBED, UNSUBSCRIBED, BOUNCED), `SubscriberSource`
(WEBSITE, REFERRAL, SOCIALS, OTHER), `ArticleStatus` (DRAFT, REVIEW, PUBLISHED), `NewsletterStatus` (DRAFT,
SCHEDULED, SENT, SENDING), `DeliveryStatus` (QUEUED, SENDING, SENT, FAILED, UNSURE, SKIPPED), `DeliveryReport`
(DELIVERED, BOUNCED, SUPPRESSED, SPAM, FAILED), `EmailKind`
(CONFIRMATION, TEST, ISSUE), `StoryFormat` (SUMMARY, FULL), `DiscoveryStatus` (NEW, REVIEWED, REJECTED, PUBLISHED).

Status fields, except in `NewsletterDelivery`, have no defaults; callers must set them.

## Client and configuration

- `database/src/client.ts` exports one `prisma` instance using `PrismaPg`, cached on `globalThis` outside production.
- `DATABASE_URL` comes from the environment. Locally the client also loads `database/.env`; dotenv does not
  override variables that are already set.
- `prisma generate` does not connect to the database or need `DATABASE_URL`.

## Local database

`npm run dev:local` (`scripts/dev-local.mjs`) needs no Docker. It uses `prisma dev`, applies committed migrations,
upserts `admin@local.test` / `localadmin` and `editor@local.test` / `localeditor`, adds three starting sections if there
are none, and runs the app. It sets `DATABASE_URL` itself, so `database/.env`
is never used, and it refuses a non-local address. Data is kept between runs.

To reset it, stop the command, then from `database/` run `npx prisma dev rm stayplugged`.

## Migrations

Existing: `20260721175022_init`, `20260722204855_password_hash`, `20270101120000_rate_limits`,
`20270101130000_pending_subscribers`, `20270101140000_email_log`,
`20270101150000_waiting_confirmations`, `20270101160000_image_uploads`, `20270102120000_issue_editor`, `20270102130000_send_issues`. The second adds a required column with no default,
so it fails if `User` already contains rows.

```bash
cd database
npx prisma migrate dev --name <change>   # development database only
npx prisma migrate deploy                # apply committed migrations
```

Pull request checks apply every migration to an empty database and compare the result with the schema.

Releases apply them to production, after the build and before the deploy. A release with pending migrations stops until
someone starts it with `apply_migrations` ticked; see [deployment.md](deployment.md#releases). If a migration fails, the
deploy does not run and the live app stays. Fix the cause, then use `prisma migrate resolve` before releasing again.

The live app runs on the new schema until the deploy finishes, and a rollback does not undo migrations. Every migration
must therefore work with the previous release's code:

| Change | First release | Later release |
| --- | --- | --- |
| Add a required column | Add it as nullable or with a default; write to it | Backfill, then make it required |
| Rename a column | Add the new one, write both, backfill | Switch reads, then drop the old one in a further release |
| Drop a column | Stop using it in code and the Prisma schema, but leave it in the database | Drop it |

Never edit a migration that has been applied; add a new one.

## Conventions

- Select only the fields needed; never return `passwordHash` from a query that feeds the UI.
- Load relations with `include`/`select` rather than querying in loops.
- Use transactions when one action writes several records, such as an article and its revision.
- Store emails in lowercase. Login lowercases its input, but PostgreSQL uniqueness is case-sensitive.
