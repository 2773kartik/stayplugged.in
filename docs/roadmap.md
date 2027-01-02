# Roadmap

## Built

- npm workspace with the app and shared database package
- Prisma schema and eight migrations
- Auth.js credentials login, JWT session with role, login page, sign out, login rate limits
- Article drafts in `/admin`: list, create, edit in Markdown with formatting buttons and preview, text history and restore
- Review: editors submit, admins send back, publish or take down; rules covered by unit tests
- Sections: admins add and rename them at `/admin/sections`
- Public article pages at `/articles/[slug]` with link previews, and all stories at `/articles`
- Newsletter signup with a confirmation email, bot check and limits ([details](newsletter.md)); hidden in production until
  its settings are added in Azure
- Email sending through Azure Communication Services, with reader counts and failures at `/admin/newsletter`, where
  admins also send confirmations that had to wait
- Unsubscribe page and one-click unsubscribe for mail apps; no email links to them until issues are sent
- Newsletter issues: admins write them, choose stories as summaries or in full, preview them and email themselves a test;
  not sent to readers yet ([details](newsletter.md#issues))
- Home page with up to six stories featured by an admin, or the newest six if none are
- Story cards: a sideways row on the home page (stacked on phones), a grid at `/articles`, with the cover image or a colour for the section
- Image uploads: a cropped cover and images in the text, with descriptions and credits; hidden in production until the
  [storage settings](deployment.md#environment-variables) are added in Azure
- Weekly release workflow with production migrations ([details](deployment.md#releases)); first release 1 January 2027
- Lint, unit test, build and migration checks on pull requests

## Planned

- Review comments when an article is sent back (later, once there are editors who need it)
- Tag management, and a page to browse or reuse uploaded images
- Public section and tag pages
- Sending issues to readers, then delivery and bounce tracking
- Automated tests beyond the article rules

## Possible later

- AI discover, summarize and publish workflows: deferred, may be dropped ([notes](workflows.md))
- Email campaigns and analytics
- AI-generated images (`GeneratedImage` table exists)

## Next tasks

1. Add the settings in [newsletter.md](newsletter.md#turning-it-on) to turn on newsletter signup.
2. Sending an issue in batches, with progress, pause and retries.
3. Delivery and bounce reports from Azure, before the first large send.

## Decisions needed

1. Store rendered HTML, or render Markdown on request? The brief mentions HTML; the schema stores only Markdown.
