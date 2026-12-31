# @stayplugged/database

The only place that defines the schema or constructs a `PrismaClient`. Full reference: `../docs/database.md`.

- Exports TypeScript source (`src/index.ts`) with no build step; consumers must transpile it.
- After editing `prisma/schema.prisma`: create a migration, run `npm run generate`, update `../docs/database.md`.
- Never edit a migration that has been applied. Add a new one.
- `.env` here may point at a real database. Check with the user before any `migrate` or `db` command.
- `prisma.config.ts` supplies the connection URL for the CLI; `src/client.ts` supplies it at runtime.
