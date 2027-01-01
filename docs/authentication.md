# Authentication

Auth.js v5 beta, configured in `stayplugged/auth.ts`. There is no public registration.

## Implemented

1. `/login` posts to the `login` server action, which calls `signIn("credentials")` and redirects to `/admin`.
   Failures return a message to the form: one for rejected credentials, another for server faults.
2. `authorize` checks both fields are strings, lowercases the email, loads the user and compares the bcrypt hash.
3. A JWT session lasting 30 days is stored in Auth.js's HTTP-only cookie. Reading it needs no database query.
4. The user ID and role are copied into the token and session. `/api/auth/[...nextauth]` exposes the Auth.js handlers.
5. `stayplugged/lib/session.ts` is how pages read the session: `getCurrentUser()` returns the user or null, and
   `requireUser()` redirects to `/login`. A session without a role (issued before roles were stored) counts as signed out.
   `requireAdmin()` also sends editors back to `/admin`.
6. `/admin` is open to editors and admins; `/admin/sections` is admin-only. Signed-in users who visit `/login` are sent to `/admin`.
7. The header shows an Admin link and a sign-out button to signed-in users.

### Login limits

`authorize` in `auth.ts` counts attempts before checking the password, through `lib/rate-limit.ts` and the `RateLimitHit` table:

- 5 failures in 15 minutes for one email from one IP address.
- 30 failures in 15 minutes for one email from anywhere. IP addresses can be rotated or faked, so this is the real limit.

A successful login clears the first count. A blocked attempt is not counted, so the block ends on its own. Unknown emails
are limited the same way. Someone using many addresses can still keep one account blocked while the attack lasts; existing
sessions keep working. Keys are stored as HMAC hashes and deleted at the first login attempt after they expire.

Other projects report that Azure Static Web Apps passes `x-azure-clientip`, `x-client-ip` and `x-real-ip` through from the visitor unchanged, so they
must not be trusted. `lib/client-ip.ts` uses only the last `x-forwarded-for` entry. Confirm in production that it is the
visitor's address; if it is not, the limits still work but are shared by everyone trying the same email.

There is deliberately no `proxy.ts`. Every page must check the session itself anyway, and every route already renders
dynamically, so a proxy would only repeat the check. Reconsider it if there are many admin routes or static pages to
protect; exclude `/.swa/*` if you add one.

Session types live in `stayplugged/next-auth.d.ts`. Do not name that file `auth.d.ts`: TypeScript ignores it next to `auth.ts`.

## Known gaps

| Gap | Effect |
| --- | --- |
| No password reset page | A forgotten password needs `npm run create-admin`. It does not lift a login block, which ends within 15 minutes |

## Rules for new work

- Call `requireUser()` in every admin page, not only in a layout: layouts do not re-run on client-side navigation.
- In server actions and route handlers, use `getCurrentUser()` and check the role before doing any work.
- Role changes only reach a JWT at next login unless the token is refreshed. Account for this when revoking access.
- Return the same error for an unknown email and a wrong password.

## Creating an admin

`npm run create-admin` prompts for an email, name and hidden password, then creates an ADMIN or, after confirmation,
resets an existing user. It uses `DATABASE_URL` from the environment or `database/.env` and shows the target first.
Agents must not run it against a shared database; the user runs it. `npm run dev:local` creates its own local
admin and editor.

## Roles

`stayplugged/lib/articles.ts` holds the article rules and has unit tests. The server actions enforce them; `changeStatus` is
the only code that changes an existing article's status.

| Action | EDITOR | ADMIN |
| --- | --- | --- |
| Submit for review (`DRAFT` to `REVIEW`); needs a summary and text | Own | Any |
| Move back to draft (`REVIEW` to `DRAFT`) | Own | Any |
| Publish (`REVIEW` to `PUBLISHED`) | **No** | Yes |
| Create articles, edit own drafts | Yes | Yes |
| See or edit someone else's draft | **No** | Yes |
| Take down (`PUBLISHED` to `DRAFT`) | **No** | Yes |
| Feature a published article on the home page (up to 6) | **No** | Yes |
| Add or rename sections | **No** | Yes |
| Change a published article (each change saves a revision) | **No** | Yes |

An article that has ever been published keeps its slug and first publication date, even after it is taken down and
republished. Public pages read articles only through `stayplugged/lib/published.ts`, which filters to `PUBLISHED`.

## Environment

`AUTH_SECRET` signs and encrypts sessions. If it is missing, `/api/auth/*` returns 500 and login fails.
Changing it signs everyone out.
