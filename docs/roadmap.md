# Roadmap

## Built

- npm workspace with the app and shared database package
- Prisma schema and two migrations
- Auth.js credentials login, JWT session with role, login page, sign out
- Article drafts in `/admin`: list, create, edit in Markdown with preview, text history and restore
- Review: editors submit, admins send back or publish; rules covered by unit tests
- Sections: admins add and rename them at `/admin/sections`
- Placeholder home page
- Weekly release workflow with production migrations ([details](deployment.md#releases)); not yet run
- Lint, unit test, build and migration checks on pull requests

## Planned

- Unpublishing, review comments; tag and image management
- Public article, section and tag pages
- Newsletter signup, verification, unsubscribe and sending
- Automated tests beyond the article rules

## Possible later

- AI discover, summarize and publish workflows: deferred, may be dropped ([notes](workflows.md))
- Email campaigns and analytics
- AI-generated images (`GeneratedImage` table exists)

## Next tasks

1. Build the public article page and latest stories on the home page.
2. Rate-limit login.
3. Run the first release by hand and confirm it reaches production.

## Decisions needed

1. Where are uploaded images stored? Not needed for the first articles.
2. Which email provider sends newsletters?
3. Store rendered HTML, or render Markdown on request? The brief mentions HTML; the schema stores only Markdown.
