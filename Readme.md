# Project Context: StayPlugged

I am building **StayPlugged**, an AI-assisted newsletter and content publishing platform focused on delivering meaningful, high-quality content to an Indian audience.

The project is being built as a long-term product, not a disposable prototype. I want clean architecture, maintainable code, sensible engineering decisions, and the ability to scale without unnecessary infrastructure complexity.

## 1. Product vision

StayPlugged is a newsletter platform that:
- Discovers interesting and relevant topics and articles.
- Uses AI to assist with research, summarization, and content creation.
- Allows human review and editing before publication.
- Publishes curated articles through a website and newsletter.
- Organizes content into sections such as Technology, Business, Science, etc.
- Supports article tags, featured articles, images, and rich content.
- Eventually supports newsletter subscriptions and email campaigns.

An important principle: **Avoid AI slop.** Content should be genuinely useful, well-researched, readable, and relevant to Indian readers. AI should assist the editorial process, not blindly generate and publish content.

## 2. Repository structure

The Git repository is named `staypluggedin`.

Current intended structure:

```text
staypluggedin/
│
├── stayplugged/              # Next.js application
│   ├── app/
│   ├── components/
│   ├── lib/
│   ├── auth.ts
│   ├── tsconfig.json
│   └── package.json
│
├── database/                 # Shared database package
│   ├── prisma/
│   ├── src/
│   │   ├── client.ts
│   │   └── index.ts
│   └── package.json
│
├── workflows/                # AI/content workflows
│   ├── discover/
│   ├── summarize/
│   ├── publish/
│   └── package.json
│
├── tests/
├── docs/
├── scripts/
├── package.json
└── README.md
```

This is an npm workspaces monorepo.

Important: `stayplugged`, `database`, and `workflows` are separate workspaces. The Next.js application is NOT at the repository root.

## 3. Technology stack

### Frontend and application
- Next.js 16 (App Router)
- React 19
- TypeScript
- Tailwind CSS 4
- shadcn/ui components
- Lucide React

### Database
- PostgreSQL
- Azure Database for PostgreSQL Flexible Server
- Prisma ORM 7
- Prisma PostgreSQL driver adapter (`@prisma/adapter-pg`)
- Shared Prisma client exposed through `@stayplugged/database`

### Authentication
- Auth.js / NextAuth v5
- Credentials provider
- Email and password authentication
- bcrypt password hashing
- JWT session strategy
- HTTP-only secure cookies
- Roles: ADMIN and EDITOR
- No public registration initially.

Only a small number of users will access the admin dashboard.

### Hosting and infrastructure
- Azure Static Web Apps for the Next.js application.
- Azure Database for PostgreSQL Flexible Server.
- Cloudflare for DNS and domain management.
- GitHub Actions for CI/CD.
- Custom domain: stayplugged.in

The website is deployed through GitHub Actions. The workflow should deploy on pushes to `main`, with pull requests used for review and merging.

## 4. Database design

The initial data model includes:

- User: Admin and editor accounts.
- Subscriber: Newsletter subscribers and subscription status.
- Section: Content categories such as Technology and Science.
- Tag: Article tags.
- Article: Content, metadata, publishing status and author.
- ArticleTags: Many-to-many relationship between articles and tags.
- Image: Image metadata and storage references.

Important concepts:
- Articles have DRAFT, REVIEW, and PUBLISHED statuses.
- Subscribers have SUBSCRIBED, UNSUBSCRIBED, and BOUNCED statuses.
- Users have ADMIN and EDITOR roles.
- Articles belong to a section and can have multiple tags.
- Articles can have a cover image.
- Articles support Markdown and rendered HTML.

Inspect the actual Prisma schema before assuming that these are all the existing fields or relationships.

## 5. Authentication implementation

I am currently implementing:
- `auth.ts` at the Next.js application root.
- Credentials provider.
- Prisma-based user lookup.
- bcrypt password verification.
- JWT callbacks containing user ID and role.
- Session callback exposing user information.
- Login page at `/login`.
- Protected admin area at `/admin`.
- Auth.js route handler at `/api/auth/[...nextauth]`.

Authentication should remain stateless using JWT sessions. Database access is required for login and other operations, but ordinary session validation should not require a database session lookup.

## 6. AI workflows

The `workflows` workspace will contain separate workflows:

### Discover
Find potentially interesting and relevant content from configured sources.

### Summarize
Process discovered content, extract key information, generate summaries, and assist with article creation.

### Publish
Prepare reviewed content for publication and coordinate publishing operations.

These workflows should be modular and independently testable.

Do not assume that all workflows are already implemented.

## 7. Engineering principles

Follow these principles when working on the project:

1. Prefer simple architecture over unnecessary abstraction.
2. Avoid introducing microservices, Kubernetes, or complex infrastructure without a concrete requirement.
3. Keep database access centralized in the shared database package.
4. Use TypeScript strictly.
5. Validate untrusted input at application boundaries.
6. Never store plaintext passwords or secrets in source code.
7. Keep secrets in environment variables.
8. Use database migrations for schema changes.
9. Make workflows idempotent where appropriate.
10. Avoid unnecessary database queries and N+1 problems.
11. Write meaningful tests for critical functionality.
12. Avoid duplicating business logic across the application.
13. Prefer small, focused changes over unnecessary rewrites.
14. Do not introduce new dependencies without explaining why they are needed.

## 8. What I want you to do first

Before writing or changing application code:

1. Inspect the entire repository structure.
2. Read all relevant package.json files.
3. Inspect the existing Prisma schema and Prisma configuration.
4. Inspect the existing Next.js configuration and TypeScript configuration.
5. Inspect the current Auth.js implementation.
6. Inspect the GitHub Actions deployment workflow.
7. Identify existing implementations versus planned features.
8. Identify inconsistencies, technical debt, and architectural decisions that need clarification.

Do not assume that the descriptions above perfectly match the current repository. The actual code is the source of truth.

## 9. Documentation setup

I want you to establish a proper documentation and Claude Code instruction system.

Create or update:

### CLAUDE.md (repository root)
The main entry point for Claude Code. Include:
- Project overview.
- Repository structure.
- Technology stack.
- Important architecture decisions.
- Coding conventions.
- Workspace-specific instructions.
- Commands for development, testing, and deployment.
- References to detailed documentation.

### docs/architecture.md
Explain the overall architecture, application boundaries, workspace responsibilities, and communication between components.

### docs/database.md
Explain the database schema, relationships, Prisma setup, migrations, and database access conventions.

### docs/authentication.md
Document authentication, credential verification, JWT sessions, cookies, roles, and route protection.

### docs/deployment.md
Document Azure hosting, Cloudflare DNS, GitHub Actions, environment variables, and deployment procedures.

### docs/workflows.md
Document the planned AI workflows, their responsibilities, interfaces, and execution lifecycle.

### docs/roadmap.md
Separate completed features, currently implemented features, planned features, and future possibilities.

### Workspace-specific CLAUDE.md files
Add additional instructions inside `stayplugged/`, `database/`, and `workflows/` only where they provide meaningful workspace-specific guidance.

## 10. Important working rules

- Do not rewrite working code just to make it conform to your preferred architecture.
- Do not invent implementation details.
- Clearly distinguish implemented functionality from planned functionality.
- Document unresolved questions instead of making assumptions.
- Preserve existing configurations and deployment conventions.
- Do not expose secrets in documentation. Reference environment variable names only.
- Do not modify application code during this initial documentation task.
- Do not install packages or run database migrations.
- Keep documentation concise but technically useful.

At the end, provide:
1. A summary of the repository architecture.
2. The documentation files created or updated.
3. Important issues discovered.
4. Architectural decisions that need my input.
5. The next five recommended engineering tasks.

The objective is to establish a reliable project context so future Claude Code sessions can continue development without repeatedly rediscovering the architecture.