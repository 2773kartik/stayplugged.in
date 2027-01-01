# Newsletter signup

The form on the home page appears only when `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` and an email provider are set.
No provider is connected yet, so it is hidden in production. `npm run dev:local` turns it on and prints emails.

## Flow

1. The `subscribe` action checks the hidden field, the email format and Cloudflare Turnstile, then the limits below.
2. After replying, it saves a `PENDING` subscriber and sends a confirmation link. Active and bounced addresses get nothing.
3. The link opens `/subscribe/confirm`. Only its button confirms, because email scanners open links by themselves.
4. Confirming sets `SUBSCRIBED` and `verifiedAt`. **Send issues only to `SUBSCRIBED`.**

The reply is always "Check your inbox", so the form does not reveal who is subscribed. Links are signed with `AUTH_SECRET`
and last 7 days; changing the secret breaks links already sent. Unconfirmed signups older than 7 days are deleted at the
next signup.

## Limits

| Limit | Value |
| --- | --- |
| Signups from one IP address | 20 an hour; mobile networks share addresses |
| Confirmation emails to one address | 1 every 15 minutes |
| Confirmation emails in total | 60 an hour, under Azure's default of 100 |

## Turning it on

1. In Cloudflare, open **Turnstile**, add a widget in **Managed** mode for `stayplugged.in` and any `www` or Azure hostname in use.
2. Connect a provider in `stayplugged/lib/email.ts`.
3. Set both Turnstile variables on the Azure Static Web App. The secret key must never reach the browser or the repo.
