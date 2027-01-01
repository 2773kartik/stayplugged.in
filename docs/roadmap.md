# Roadmap

## Built

- npm workspace with the app and shared database package
- Prisma schema and two migrations
- Auth.js credentials login, JWT session with role, login page, sign out
- Placeholder `/admin` page for signed-in users, checked on the server ([details](authentication.md))
- Placeholder home page
- Weekly release workflow with production migrations ([details](deployment.md#releases)); not yet run
- Lint, build and migration checks on pull requests

## Planned

- Article, section, tag and image management with revisions; editors submit for review, admins publish
- Public article, section and tag pages
- Newsletter signup, verification, unsubscribe and sending
- Automated tests

## Possible later

- AI discover, summarize and publish workflows: deferred, may be dropped ([notes](workflows.md))
- Email campaigns and analytics
- AI-generated images (`GeneratedImage` table exists)

## Next tasks

1. Build article writing: list, create and edit Markdown drafts, preview, revisions, starting sections.
2. Build submit-for-review and admin-only publishing, with tests for the role rules.
3. Build the public article page and latest stories on the home page.
4. Rate-limit login.
5. Run the first release by hand and confirm it reaches production.

## Decisions needed

1. Where are uploaded images stored? Not needed for the first articles.
2. Which email provider sends newsletters?
3. Store rendered HTML, or render Markdown on request? The brief mentions HTML; the schema stores only Markdown.
