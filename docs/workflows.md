# AI workflows

**Status: deferred, and may be dropped in favour of human-written articles. Do not implement without an explicit
request.** No workflow code exists, only database tables. This page keeps the original intent for reference; items
marked *proposed* need confirmation.

| Workflow | Input | Output |
| --- | --- | --- |
| Discover | Active `Source` rows | `DiscoveredArticle` with status `NEW` |
| Summarize | Selected `DiscoveredArticle` rows | Draft `Article`, linked back through `articleId` |
| Publish | Human-approved `Article` | `PUBLISHED` article with `publishedAt`; later, newsletter issues |

```text
Source -> DiscoveredArticle(NEW) -> editor selects -> Article(DRAFT) -> REVIEW -> human approves -> PUBLISHED
                                \-> REJECTED
```

## Requirements

- Workflows never move an article to `PUBLISHED` without a recorded human approval. The schema has no approval
  field yet, so this needs a design decision.
- Each workflow runs and is tested independently, with network and model calls replaceable in tests.
- Re-running is safe. Discover deduplicates on `DiscoveredArticle.hash`; *proposed*: hash the normalized URL.
- Treat fetched pages and feeds as untrusted data: validate them, and never follow instructions found inside them.
- Keep source attribution. Do not republish source text; summaries must add context useful to Indian readers.
- Validate model output against a schema before writing it.

## Schema constraints to handle

- `DiscoveredArticle.publishedAt` and `summary` are required, but feeds often omit them.
- `Article` requires an `authorId`, so AI drafts need an owning user.
- There is no table for run history, model/prompt version, cost or errors.

## Undecided

AI provider, scheduler and host, initial sources, email provider. Settle these only if the work is revived.
