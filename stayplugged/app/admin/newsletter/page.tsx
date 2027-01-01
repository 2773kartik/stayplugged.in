import type { Metadata } from "next";
import Link from "next/link";

import { linkClass } from "@/components/form-styles";
import { formatDateTime } from "@/lib/dates";
import { getNewsletterStats } from "@/lib/newsletter-stats";
import { requireAdmin } from "@/lib/session";
import { SendWaiting } from "./send-waiting";

export const metadata: Metadata = {
  title: "Newsletter | StayPlugged.in",
  robots: { index: false },
};

function Numbers({ heading, items }: { heading: string; items: [label: string, value: number][] }) {
  return (
    <section className="mt-8">
      <h2 className="font-medium">{heading}</h2>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {items.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse justify-end rounded-xl border border-foreground/10 p-4">
            <dt className="mt-1 text-sm text-foreground/60">{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{value.toLocaleString("en-IN")}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default async function NewsletterPage() {
  await requireAdmin();
  const { readers, emails, failures, waiting } = await getNewsletterStats();

  return (
    <div className="py-6 sm:py-8">
      <Link href="/admin" className={linkClass}>All articles</Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Newsletter</h1>

      <Numbers
        heading="Readers"
        items={[
          ["Subscribed", readers.subscribed],
          ["Joined in the last 7 days", readers.joined7Days],
          ["Joined in the last 30 days", readers.joined30Days],
          ["Waiting to confirm", readers.pending],
          ["Unsubscribed", readers.unsubscribed],
          ["Bounced", readers.bounced],
        ]}
      />
      <Numbers
        heading="Emails"
        items={[
          ["Sent in the last hour", emails.sentLastHour],
          ["Sent in the last 30 days", emails.sent30Days],
          ["Failed in the last 30 days", emails.failed30Days],
        ]}
      />
      <SendWaiting waiting={waiting} />

      <section className="mt-8">
        <h2 className="font-medium">Latest failures</h2>
        <p className="mt-1 text-sm text-foreground/60">
          Emails that could not be handed to the email provider. One that was accepted can still bounce later, which is
          not shown here yet.
        </p>
        {failures.length > 0 ? (
          <ul className="mt-3 divide-y divide-foreground/10 border-y border-foreground/10">
            {failures.map((failure) => (
              <li key={failure.id} className="py-3 text-sm">
                <p>
                  <span className="font-medium break-all">{failure.subscriber?.email ?? "Deleted signup"}</span>{" "}
                  <span className="text-foreground/60">Confirmation · {formatDateTime(failure.createdAt)}</span>
                </p>
                <p className="mt-1 break-words text-foreground/70">{failure.error}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-foreground/70">None in the last 30 days.</p>
        )}
      </section>
    </div>
  );
}
