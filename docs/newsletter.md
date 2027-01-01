# Newsletter signup and unsubscribe

The form on the home page appears only when `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `NEWSLETTER_LINK_SECRET` and an
email provider are set.
No provider is connected yet, so it is hidden in production. `npm run dev:local` turns it on and prints emails.

## Flow

1. The `subscribe` action checks the hidden field, the email format and Cloudflare Turnstile, then the limits below.
2. After replying, it saves a `PENDING` subscriber and sends a confirmation link. Active and bounced addresses get nothing.
3. The link opens `/subscribe/confirm`. Only its button confirms, because email scanners open links by themselves.
4. Confirming sets `SUBSCRIBED` and `verifiedAt`. **Send issues only to `SUBSCRIBED`.**

The reply is always "Check your inbox", so the form does not reveal who is subscribed. Links are signed with
`NEWSLETTER_LINK_SECRET`. Confirmation links last 7 days; unsubscribe links never expire, so changing the secret breaks
every one already sent. It is separate from `AUTH_SECRET` so that one can be replaced after a leak. Unconfirmed signups
older than 7 days are deleted at the next signup.

## Limits

| Limit | Value |
| --- | --- |
| Signups from one IP address | 20 an hour; mobile networks share addresses |
| Confirmation emails to one address | 1 every 15 minutes |
| Confirmation emails in total | 60 an hour, under Azure's default of 100 |

## Unsubscribing

Every issue must include both parts of `unsubscribeLinks(subscriberId)` from `stayplugged/lib/newsletter.ts`:

- `link`, in the email text. It opens `/unsubscribe`, where a button confirms.
- `headers`, for the Unsubscribe button in mail apps, which sends a POST to `/unsubscribe/one-click`.

Both set `UNSUBSCRIBED` and `unsubscribedAt`, need no login and never expire. Nothing sends issues yet, so no email
contains them so far. Signing up and confirming again resubscribes.

## Turning it on

1. In Cloudflare, open **Turnstile**, add a widget in **Managed** mode for `stayplugged.in` and any `www` or Azure hostname in use.
2. Connect a provider in `stayplugged/lib/email.ts`.
3. Set `NEWSLETTER_LINK_SECRET` on the Azure Static Web App to a new random value of at least 32 characters.
4. Set both Turnstile variables there too. The secret key must never reach the browser or the repo.
