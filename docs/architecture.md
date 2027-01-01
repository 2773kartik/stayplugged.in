# Architecture

```text
Browser -> Cloudflare DNS -> Azure Static Web Apps (Next.js, server-rendered)
                                   |
                                   v  @stayplugged/database (in-process)
                             Azure PostgreSQL
                                   ^
                                   |  same package
                             workflows/  (deferred, may be dropped)
```

## Responsibilities

| Workspace | Owns | Must not |
| --- | --- | --- |
| `stayplugged` | Public site, admin UI, auth, HTTP boundary | Construct Prisma clients, run long AI jobs in requests |
| `database` | Schema, migrations, client | Contain UI, HTTP or AI logic |
| `workflows` (deferred) | Discover, summarize, publish jobs | Import from `stayplugged` |

Dependencies point one way: `stayplugged` and `workflows` depend on `database`. If workflows are
built, they are intended to coordinate through database state, so no queue or service-to-service API is needed at this stage.

## Decisions in force

- **One deployable.** `database` is bundled into the app; it is not a service.
- **Source-only shared package.** Next.js transpiles it through `transpilePackages`.
- **Stateless sessions.** JWTs; no session table.
- **Markdown is the stored article format** (`contentMd`). There is no rendered-HTML column.
  `components/markdown.tsx` renders it with `react-markdown`, which shows raw HTML as text instead of rendering it.
  The editor's formatting buttons insert Markdown; their rules are in `lib/markdown-edit.ts`.
- **The home page reads its stories on every visit.** At most six small records, so a cache is not worth the delay it adds.
  If the database is unreachable, the page loads without stories.

Open decisions are listed in [roadmap.md](roadmap.md#decisions-needed).
