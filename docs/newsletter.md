# Newsletter signup and unsubscribe

The form on the home page appears only when `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `NEWSLETTER_LINK_SECRET`,
`AZURE_EMAIL_CONNECTION_STRING` and `EMAIL_FROM` are set. `npm run dev:local` turns it on and prints emails.

Emails go through Azure Communication Services from `news.stayplugged.in`, in `stayplugged/lib/azure-email.ts`. Microsoft
retires that service on 30 September 2028, so replace the provider in `stayplugged/lib/email.ts` before then. Azure
accepting an email does not mean it was delivered; see [Delivery reports](#delivery-reports).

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
| Confirmation emails in total | 25 a minute and 60 an hour |
| Issue emails | 20 a minute and 70 an hour |
| Test emails | 10 an hour |
| All emails together | 28 a minute and 95 an hour, under Azure's defaults of 30 and 100 |

The last four are in `stayplugged/lib/email-rates.ts`. Raise them there if Microsoft raises the limit on the account.

## Admin page

`/admin/newsletter` (admins only) shows reader counts, emails sent and the latest failures. Every email adds an `EmailLog`
row, kept for 90 days. `error` means that it could not be sent; `report` is what happened after Azure accepted it.

Confirmation emails over the limit, or refused by Azure, wait in `Subscriber.confirmationDueAt`. An admin sends them with
**Send now**, up to 25 a click and within the same limits. Nothing sends them automatically. At most 1,000 can wait; after
that, new signups are asked to try again. Signups left waiting for 7 days are deleted like other unconfirmed ones.

## Issues

Admins write issues at `/admin/newsletter/new`: subject, inbox preview, a Markdown introduction, and up to 20 published
stories in any order and from any sections. Each story is included as its summary with a "Read more" link, or in full.

- `stayplugged/lib/issue-email.ts` turns the Markdown into an HTML email with inline styles, and a plain-text version.
- The preview and its size show the saved draft. Gmail is reported to cut emails off after about 102 KB of HTML, so the
  page warns from 80 KB. Images do not count, because they are links.
- Stories are read when the email is made, so later edits show up. One that is taken down is left out, and has to be
  removed before the issue can be saved again.
- **Send me a test** emails the saved draft to the signed-in admin, up to 10 an hour. Its unsubscribe link has no reader.

### Sending

**Send to readers** fixes the email and the list of `SUBSCRIBED` readers, then the issue's page sends it in batches of
up to 10. Nothing runs in the background: closing the page pauses, and **Continue** carries on. The page sends the
fingerprint of the preview it showed, so an issue or story that changed meanwhile is not sent unseen.

Each reader has a `NewsletterDelivery` row, which a batch claims before emailing them. Two open tabs therefore never
email someone twice. What happens when an email is not accepted (`stayplugged/lib/send-outcome.ts`):

| Problem | Result |
| --- | --- |
| Azure is busy or could not be reached | Tried again after 1 and 2 minutes, then `FAILED` |
| Azure refuses this email | `FAILED`; **Retry failed** queues it again |
| The connection broke, or a batch was cut off | `UNSURE`; only sent again if an admin chooses to, as it may arrive twice |
| Azure's limit is reached | The reader stays queued; sending waits 10 minutes |
| Wrong key, sender or address of the service | The reader stays queued; sending stops and shows why |
| Three emails in a row fail | Sending stops and shows why |

Readers who unsubscribe or bounce before their turn are skipped.

## Delivery reports

After accepting an email, Azure reports what happened to it through Event Grid, which posts to `/api/email-reports`. The
address ends in `?key=`, which must match `EMAIL_REPORTS_KEY`. We choose each email's ID before sending it
(`messageId`), so a report can be matched to its `EmailLog` and `NewsletterDelivery` rows. Reports can arrive twice or out
of order; only a newer one replaces an older one.

| Azure says | Saved as | Effect on the reader |
| --- | --- | --- |
| Delivered, Expanded | `DELIVERED` | None |
| Bounced | `BOUNCED` | Becomes `BOUNCED` and gets no more emails |
| Suppressed | `SUPPRESSED` | None; Azure did not try, because the address bounced before |
| FilteredSpam, Quarantined | `SPAM` | None |
| Failed | `FAILED` | None |

A report also settles an `UNSURE` email as sent. "Delivered" means that the reader's mail server took it, not that it
reached the inbox. Nothing brings back a `BOUNCED` reader, not even signing up again; change `Subscriber.status` by hand.

To turn it on, release the code first, because Azure checks the address when you save it:

1. Set `EMAIL_REPORTS_KEY` on the Azure Static Web App to a new random value of at least 32 letters and digits.
2. In the Azure portal, open **Subscriptions > your subscription > Resource providers** and register `Microsoft.EventGrid`.
3. Open the Communication Services resource, then **Events > Add Event Subscription**. Choose only **Email Delivery Report
   Received**, endpoint type **Web Hook**, and the endpoint `https://stayplugged.in/api/email-reports?key=<the value>`.
4. Send yourself a test from an issue. Within a few minutes `/admin/newsletter` shows the time of the last report.

## Unsubscribing

Every issue must include both parts of `unsubscribeLinks(subscriberId)` from `stayplugged/lib/newsletter.ts`:

- `link`, in the email text. It opens `/unsubscribe`, where a button confirms.
- `headers`, for the Unsubscribe button in mail apps, which sends a POST to `/unsubscribe/one-click`.

Both set `UNSUBSCRIBED` and `unsubscribedAt`, need no login and never expire. Signing up and confirming again resubscribes.

## Turning it on

1. In Cloudflare, open **Turnstile**, add a widget in **Managed** mode for `stayplugged.in` and any `www` or Azure hostname in use.
2. In Azure, verify the domain with SPF and both DKIM records, and connect it to the Communication Services resource.
   Then set `AZURE_EMAIL_CONNECTION_STRING`, `EMAIL_FROM` and optionally `EMAIL_REPLY_TO` on the Azure Static Web App.
3. Set `NEWSLETTER_LINK_SECRET` on the Azure Static Web App to a new random value of at least 32 characters.
4. Set both Turnstile variables there too. The secret key must never reach the browser or the repo.

To send real emails from your own machine, put the email variables in `stayplugged/.env` (not committed) and start with
`EMAIL_TRANSPORT=azure`. In PowerShell: `$env:EMAIL_TRANSPORT="azure"; npm run dev:local`.
