import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { prisma } from "@stayplugged/database";
import { linkClass, secondaryButtonClass } from "@/components/form-styles";
import { Markdown } from "@/components/markdown";
import { editableBy } from "@/lib/articles";
import { formatDateTime } from "@/lib/dates";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { restoreRevision } from "../../actions";

export const metadata: Metadata = {
  title: "Article history | StayPlugged.in",
  robots: { index: false },
};

export default async function HistoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ revision?: string | string[] }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const { revision: requested } = await searchParams;

  const article = await prisma.article.findFirst({
    where: { id, ...editableBy(user) },
    select: {
      title: true,
      status: true,
      revisions: {
        select: { id: true, createdAt: true, editor: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!article) notFound();

  const { revisions } = article;
  const selected = revisions.find((revision) => revision.id === requested) ?? revisions[0];
  const content =
    selected &&
    (await prisma.articleRevision.findUnique({ where: { id: selected.id }, select: { contentMd: true } }));
  const isCurrent = selected?.id === revisions[0]?.id;

  return (
    <div className="py-6 sm:py-8">
      <Link href={`/admin/articles/${id}`} className={linkClass}>Back to editing</Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">History</h1>
      <p className="mt-2 text-sm text-foreground/70">
        Every saved change to the text of “{article.title}”. Title, summary and section changes are not kept.
      </p>

      <ol className="mt-6 max-h-72 divide-y divide-foreground/10 overflow-y-auto rounded-lg border border-foreground/15">
        {revisions.map((revision, index) => (
          <li key={revision.id}>
            <Link
              href={`?revision=${revision.id}`}
              scroll={false}
              aria-current={revision.id === selected?.id ? "true" : undefined}
              className={cn(
                "flex justify-between gap-4 px-4 py-3 text-sm hover:bg-foreground/5",
                revision.id === selected?.id && "bg-foreground/5 font-medium",
              )}
            >
              <span>
                {formatDateTime(revision.createdAt)}
                {index === 0 && " (current)"}
              </span>
              <span className="text-foreground/70">{revision.editor.name}</span>
            </Link>
          </li>
        ))}
      </ol>

      {selected && content && (
        <section className="mt-8">
          {!isCurrent && (article.status === "DRAFT" || content.contentMd.trim()) && (
            <form action={restoreRevision} className="mb-6">
              <input type="hidden" name="revisionId" value={selected.id} />
              <button type="submit" className={secondaryButtonClass}>{article.status === "PUBLISHED" ? "Restore and publish this version" : "Restore this version"}</button>
            </form>
          )}
          {content.contentMd.trim() ? (
            <Markdown>{content.contentMd}</Markdown>
          ) : (
            <p className="text-foreground/60">This version has no text.</p>
          )}
        </section>
      )}
    </div>
  );
}
