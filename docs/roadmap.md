# Roadmap

## Built

- npm workspace with the app and shared database package
- Prisma schema and two migrations
- Auth.js credentials login, JWT session with role, login page, sign out
- Article drafts in `/admin`: list, create, edit in Markdown with preview, text history and restore
- Sections: admins add and rename them at `/admin/sections`
- Placeholder home page
- Azure deployment workflow; lint and build checks on pull requests

## Planned

- Submit for review and publishing; tag and image management
- Public article, section and tag pages
- Newsletter signup, verification, unsubscribe and sending
- Automated tests

## Possible later

- AI discover, summarize and publish workflows: deferred, may be dropped ([notes](workflows.md))
- Email campaigns and analytics
- AI-generated images (`GeneratedImage` table exists)

## Next tasks

1. Build submit-for-review and admin-only publishing, with tests for the role rules.
2. Build the public article page and latest stories on the home page.
3. Rate-limit login.
4. Document and agree a production migration step.

## Decisions needed

1. Where are uploaded images stored? Not needed for the first articles.
2. Which email provider sends newsletters?
3. Should production migrations run in CI or stay manual?
4. Store rendered HTML, or render Markdown on request? The brief mentions HTML; the schema stores only Markdown.
