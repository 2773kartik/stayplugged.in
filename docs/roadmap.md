# Roadmap

## Built

- npm workspace with the app and shared database package
- Prisma schema and two migrations
- Auth.js credentials login, JWT session, login page
- Placeholder home page
- Azure deployment workflow

## In progress

- Admin access: role in session, route protection, `/admin` page ([details](authentication.md#known-gaps))

## Planned

- Article, section, tag and image management with revisions; editors submit for review, admins publish
- Public article, section and tag pages
- Newsletter signup, verification, unsubscribe and sending
- Automated tests and pull-request checks

## Possible later

- AI discover, summarize and publish workflows: deferred, may be dropped ([notes](workflows.md))
- Email campaigns and analytics
- AI-generated images (`GeneratedImage` table exists)

## Next five tasks

1. Finish admin access: put `role` in the JWT/session, enforce it on the server, add `/admin`, show login errors.
2. Commit the root lockfile, pin `next-auth` and `lucide-react`, and remove `stayplugged/package-lock.json`.
3. Add pull-request checks for lint, build and a first set of auth tests.
4. Add a safe way to create the first admin user, and a documented production migration step.
5. Build article writing, submit-for-review and admin publishing, then the public article page.

## Decisions needed

1. Can editors edit other people's drafts, or change an article after it is published?
2. Where are images stored?
3. Which email provider sends newsletters?
4. Should production migrations run in CI or stay manual?
5. Store rendered HTML, or render Markdown on request? The brief mentions HTML; the schema stores only Markdown.
