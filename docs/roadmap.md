# Roadmap

## Built

- npm workspace with the app and shared database package
- Prisma schema and three migrations
- Auth.js credentials login, JWT session with role, login page, sign out, login rate limits
- Article drafts in `/admin`: list, create, edit in Markdown with preview, text history and restore
- Review: editors submit, admins send back, publish or take down; rules covered by unit tests
- Sections: admins add and rename them at `/admin/sections`
- Public article pages at `/articles/[slug]` with link previews, and all stories at `/articles`
- Home page with up to six stories featured by an admin, or the newest six if none are
- Weekly release workflow with production migrations ([details](deployment.md#releases)); not yet run
- Lint, unit test, build and migration checks on pull requests

## Planned

- Review comments when an article is sent back (later, once there are editors who need it)
- Tag and image management
- Public section and tag pages, preview images for shared links
- Newsletter signup, verification, unsubscribe and sending
- Automated tests beyond the article rules

## Possible later

- AI discover, summarize and publish workflows: deferred, may be dropped ([notes](workflows.md))
- Email campaigns and analytics
- AI-generated images (`GeneratedImage` table exists)

## Next tasks

1. Run the first release and confirm it reaches production.
2. Newsletter signup with email verification and bot protection; needs email sending set up first.

## Decisions needed

1. Where are uploaded images stored? Not needed for the first articles.
2. Which email provider sends newsletters?
3. Store rendered HTML, or render Markdown on request? The brief mentions HTML; the schema stores only Markdown.
