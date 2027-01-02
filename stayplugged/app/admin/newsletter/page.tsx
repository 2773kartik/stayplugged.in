import type { Metadata } from "next";
import Link from "next/link";

import { prisma } from "@stayplugged/database";
import { linkClass, primaryButtonClass } from "@/components/form-styles";
import { formatDateTime } from "@/lib/dates";
import { REPORT_LABEL } from "@/lib/delivery-reports";
import { getNewsletterStats } from "@/lib/newsletter-stats";
import { requireAdmin } from "@/lib/session";
import { SendWaiting } from "./send-waiting";

export const metadata: Metadata = {
  title: "Newsletter | StayPlugged.in",
  robots: { index: false },
};

const KIND_LABEL = { CONFIRMATION: "Confirmation", TEST: "Issue test", ISSUE: "Issue" };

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
  const [{ readers, emails, failures, waiting, lastReportAt }, issues] = await Promise.all([
    getNewsletterStats(),
    prisma.newsletterIssue.findMany({
      select: {
        id: true,
        subject: true,
        status: true,
        updatedAt: true,
        startedAt: true,
        _count: { select: { articles: true, deliveries: { where: { status: "SENT" } } } },
      },
      orderBy: { updatedAt: "desc" },
      take: 50,
    }),
  ]);

  return (
    <div className="py-6 sm:py-8">
      <Link href="/admin" className={linkClass}>All articles</Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Newsletter</h1>
        <Link href="/admin/newsletter/new" className={primaryButtonClass}>New issue</Link>
      </div>

      <section className="mt-8">
        <h2 className="font-medium">Issues</h2>
        {issues.length > 0 ? (
          <ul className="mt-3 divide-y divide-foreground/10 border-y border-foreground/10">
            {issues.map((issue) => (
              <li key={issue.id}>
                <Link href={`/admin/newsletter/${issue.id}`} className="block py-4 hover:bg-foreground/5">
                  <span className="block font-medium break-words">{issue.subject}</span>
                  <span className="mt-1 block text-sm text-foreground/60">
                    {issue.status === "DRAFT"
                      ? `Draft · ${issue._count.articles} ${issue._count.articles === 1 ? "story" : "stories"} · Updated ${formatDateTime(issue.updatedAt)}`
                      : `${issue.status === "SENT" ? "Sent" : "Not finished · Sent"} to ${issue._count.deliveries.toLocaleString("en-IN")} ${issue._count.deliveries === 1 ? "reader" : "readers"}${issue.startedAt ? ` · Started ${formatDateTime(issue.startedAt)}` : ""}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-foreground/70">No issues yet.</p>
        )}
      </section>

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
          ["Delivered in the last 30 days", emails.delivered30Days],
          ["Not delivered in the last 30 days", emails.undelivered30Days],
          ["Could not be sent in the last 30 days", emails.failed30Days],
        ]}
      />
      <p className="mt-3 text-sm text-foreground/60">
        {lastReportAt ? `Last delivery report: ${formatDateTime(lastReportAt)}.` : "No delivery reports received yet."}
      </p>
      <SendWaiting waiting={waiting} />

      <section className="mt-8">
        <h2 className="font-medium">Latest failures</h2>
        <p className="mt-1 text-sm text-foreground/60">
          Emails that could not be sent, or that were sent and did not arrive. Readers whose address does not work are
          taken off the list.
        </p>
        {failures.length > 0 ? (
          <ul className="mt-3 divide-y divide-foreground/10 border-y border-foreground/10">
            {failures.map((failure) => (
              <li key={failure.id} className="py-3 text-sm">
                <p>
                  <span className="font-medium break-all">{failure.subscriber?.email ?? (failure.kind === "TEST" ? "Test email" : "Deleted signup")}</span>{" "}
                  <span className="text-foreground/60">{KIND_LABEL[failure.kind]} · {formatDateTime(failure.createdAt)}</span>
                </p>
                <p className="mt-1 break-words text-foreground/70">{failure.error ?? [failure.report && REPORT_LABEL[failure.report], failure.reportDetail].filter(Boolean).join(". ")}</p>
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
