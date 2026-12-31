@AGENTS.md

# Next.js app

- Import alias `@/*` maps to this directory, not the repo root.
- Server Components by default; add `"use client"` only for interactivity.
- `components/ui/` holds shadcn-style primitives. Merge classes with `cn()` from `@/lib/utils`.
- `Header` calls `auth()` in the root layout, so every route is currently rendered dynamically.
- `auth.ts` imports Prisma and bcrypt. Do not import it into a client component.
- `next.config.ts` (`standalone`, tracing root, `transpilePackages`) and `scripts/prepare-standalone.mjs` are what
  make the workspace deployable. Read `../docs/deployment.md` before changing them, then run `npm run build:swa`.
- Do not add `ignoreDeprecations: "6.0"` to `tsconfig.json`: the installed TypeScript 5.9 rejects it and the build fails.
- If you add `proxy.ts` or redirects/rewrites, exclude `/.swa/*`; Azure uses it for its deployment health check.
