# Authentication

Auth.js v5 beta, configured in `stayplugged/auth.ts`. There is no public registration.

## Implemented

1. `/login` posts to the `login` server action, which calls `signIn("credentials")` and redirects to `/admin`.
   Failures return a message to the form: one for rejected credentials, another for server faults.
2. `authorize` checks both fields are strings, lowercases the email, loads the user and compares the bcrypt hash.
3. A JWT session lasting 30 days is stored in Auth.js's HTTP-only cookie. Reading it needs no database query.
4. The user ID is copied into the token and session. `/api/auth/[...nextauth]` exposes the Auth.js handlers.

## Known gaps

| Gap | Effect |
| --- | --- |
| `role` is returned by `authorize` but never copied to the token or session | `session.user.role` is typed as `string` in `auth.d.ts` but is `undefined` at runtime |
| No `proxy.ts` exists | The `authorized` callback never runs, so `/admin` has **no protection** |
| No `/admin` page | Successful login redirects to a 404 |
| No login rate limiting | Password guessing is not slowed |
| `SignOut` is not rendered | Signed-in users have no sign-out control |

Fix the first three before shipping any admin feature.

## Rules for new work

- A proxy check is a convenience redirect, not the security boundary. Also call `auth()` and check the role in every
  admin page, server action and route handler.
- Role changes only reach a JWT at next login unless the token is refreshed. Account for this when revoking access.
- Return the same error for an unknown email and a wrong password.

## Creating an admin

`npm run create-admin` prompts for an email, name and hidden password, then creates an ADMIN or, after confirmation,
resets an existing user. It uses `DATABASE_URL` from the environment or `database/.env` and shows the target first.
Agents must not run it against a shared database; the user runs it. `npm run dev:local` creates its own local admin.

## Roles

Decided, not yet implemented:

| Action | EDITOR | ADMIN |
| --- | --- | --- |
| Submit an article for review (`DRAFT` to `REVIEW`) | Yes | Yes |
| Publish (`REVIEW` to `PUBLISHED`) | **No** | Yes |

Enforce this on the server where the status changes, not only by hiding buttons. Other permissions, such as editing
someone else's draft or changing a published article, are undecided; see [roadmap.md](roadmap.md#decisions-needed).

## Environment

`AUTH_SECRET` signs and encrypts sessions. If it is missing, `/api/auth/*` returns 500 and login fails.
Changing it signs everyone out.
