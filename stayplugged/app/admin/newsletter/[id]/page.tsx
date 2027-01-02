import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { prisma } from "@stayplugged/database";
import { linkClass } from "@/components/form-styles";
import { emailConfigured } from "@/lib/email";
import { imagesConfigured } from "@/lib/image-storage";
import { getIssueEmail } from "@/lib/issues";
import { requireAdmin } from "@/lib/session";
import { IssueForm } from "../issue-form";
import { IssuePreview } from "../issue-preview";
import { getAvailableStories, STORY, toStory } from "../stories";

export const metadata: Metadata = {
  title: "Issue | StayPlugged.in",
  robots: { index: false },
};

export default async function IssuePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [issue, email, available] = await Promise.all([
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
  ]);
  if (!issue || !email) notFound();

  return (
    <div className="py-6 sm:py-8">
      <Link href="/admin/newsletter" className={linkClass}>Newsletter</Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Edit issue</h1>
      <p className="mt-2 text-sm text-foreground/70">Draft. Sending to readers is not available yet.</p>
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
      />
      <IssuePreview html={email.html} size={email.size} />
    </div>
  );
}
