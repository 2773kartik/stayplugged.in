import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { prisma } from "@stayplugged/database";
import { linkClass } from "@/components/form-styles";
import { emailConfigured } from "@/lib/email";
import { imagesConfigured } from "@/lib/image-storage";
import { formatDateTime } from "@/lib/dates";
import { countReaders, getProgress, sendingConfigured } from "@/lib/issue-sending";
import { emailHash, getIssueEmail, UNSUBSCRIBE_PLACEHOLDER } from "@/lib/issues";
import { requireAdmin } from "@/lib/session";
import { IssueForm } from "../issue-form";
import { IssuePreview } from "../issue-preview";
import { SendProgress } from "../send-progress";
import { getAvailableStories, STORY, toStory } from "../stories";

export const metadata: Metadata = {
  title: "Issue | StayPlugged.in",
  robots: { index: false },
};

export default async function IssuePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const sending = await prisma.newsletterIssue.findUnique({
    where: { id, status: { in: ["SENDING", "SENT"] } },
    select: { subject: true, status: true, startedAt: true, sentHtml: true },
  });
  if (sending) return <SendingIssue id={id} issue={sending} />;

  const [issue, email, available, readers] = await Promise.all([
    prisma.newsletterIssue.findUnique({
      where: { id, status: "DRAFT" },
      select: {
        subject: true,
        previewText: true,
        introMd: true,
        updatedAt: true,
        articles: { select: { format: true, article: { select: STORY } }, orderBy: { displayOrder: "asc" } },
      },
    }),
    getIssueEmail(id),
    getAvailableStories(),
    countReaders(),
  ]);
  if (!issue || !email) notFound();

  return (
    <div className="py-6 sm:py-8">
      <Link href="/admin/newsletter" className={linkClass}>Newsletter</Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Edit issue</h1>
      <p className="mt-2 text-sm text-foreground/70">Draft</p>
      <IssueForm
        available={available}
        issue={{
          id,
          version: issue.updatedAt.toISOString(),
          subject: issue.subject,
          previewText: issue.previewText ?? "",
          introMd: issue.introMd,
          stories: issue.articles.map(({ format, article }) => ({ ...toStory(article), format })),
        }}
        canUpload={imagesConfigured()}
        canTest={emailConfigured()}
        send={sendingConfigured() ? { hash: emailHash(email.html), readers } : undefined}
      />
      <IssuePreview html={email.html} size={email.size} />
    </div>
  );
}

async function SendingIssue({
  id,
  issue,
}: {
  id: string;
  issue: { subject: string; status: string; startedAt: Date | null; sentHtml: string | null };
}) {
  const html = (issue.sentHtml ?? "").replaceAll(UNSUBSCRIBE_PLACEHOLDER, "https://stayplugged.in/unsubscribe");
  return (
    <div className="py-6 sm:py-8">
      <Link href="/admin/newsletter" className={linkClass}>Newsletter</Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight break-words">{issue.subject}</h1>
      {issue.startedAt && (
        <p className="mt-2 text-sm text-foreground/70">Sending started {formatDateTime(issue.startedAt)}</p>
      )}
      <SendProgress id={id} done={issue.status === "SENT"} initial={await getProgress(id)} />
      <IssuePreview html={html} />
    </div>
  );
}
