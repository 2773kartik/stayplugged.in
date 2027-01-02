import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { prisma } from "@stayplugged/database";
import { CoverImage } from "@/components/cover-image";
import { linkClass } from "@/components/form-styles";
import { Markdown } from "@/components/markdown";
import { canEdit, canFeature, canMove, visibleTo } from "@/lib/articles";
import { imagesConfigured } from "@/lib/image-storage";
import { STATUS_LABEL } from "@/lib/status-label";
import { requireUser } from "@/lib/session";
import { ArticleForm } from "../article-form";
import { FeatureToggle } from "../feature-toggle";
import { StatusActions, type MoveButton } from "../status-actions";

export const metadata: Metadata = {
  title: "Article | StayPlugged.in",
  robots: { index: false },
};

export default async function EditArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;

  const [article, sections] = await Promise.all([
    prisma.article.findFirst({
      where: { id, ...visibleTo(user) },
      select: {
        id: true,
        title: true,
        slug: true,
        summary: true,
        contentMd: true,
        sectionId: true,
        status: true,
        publishedAt: true,
        featured: true,
        authorId: true,
        author: { select: { name: true } },
        section: { select: { name: true } },
        updatedAt: true,
        coverImage: { select: { id: true, url: true, alt: true, credit: true, width: true, height: true } },
      },
    }),
    prisma.section.findMany({ select: { id: true, name: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  if (!article) notFound();

  const { updatedAt, publishedAt, featured, author, section, authorId, coverImage, ...values } = article;
  const version = updatedAt.toISOString();
  const isOwn = authorId === user.id;
  const moves: MoveButton[] = [
    { move: "return", label: isOwn ? "Move back to draft" : "Send back to draft" },
    { move: "submit", label: "Submit for review" },
    { move: "publish", label: "Publish", confirm: `Publish “${article.title}”? Anyone will be able to read it.` },
    {
      move: "takeDown",
      label: "Take down",
      confirm: `Take down “${article.title}”? Readers will no longer see it, and it goes back to draft.`,
    },
  ];
  const buttons = moves.filter(({ move }) => canMove(user, article, move));
  const editable = canEdit(user, article);

  return (
    <div className="py-6 sm:py-8">
      <div className="flex justify-between">
        <Link href="/admin" className={linkClass}>All articles</Link>
        {editable && <Link href={`/admin/articles/${id}/history`} className={linkClass}>History</Link>}
      </div>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">{editable ? "Edit article" : article.title}</h1>
      <p className="mt-2 text-sm text-foreground/70">
        {STATUS_LABEL[article.status]} · By {author.name}
        {!editable && ` · ${section.name}`}
        {article.status === "PUBLISHED" && (
          <>
            {" · "}
            <Link href={`/articles/${article.slug}`} className="underline underline-offset-4">View on site</Link>
          </>
        )}
      </p>
      {canFeature(user, article) && <FeatureToggle id={id} featured={featured} />}

      {editable ? (
        <ArticleForm
          sections={sections}
          article={{
            ...values,
            coverImageId: coverImage?.id ?? "",
            coverUrl: coverImage?.url ?? "",
            coverAlt: coverImage?.alt ?? "",
            coverCredit: coverImage?.credit ?? "",
            version,
            slugLocked: publishedAt !== null,
          }}
          buttons={buttons}
          canUpload={imagesConfigured()}
        />
      ) : (
        <>
          <div className="mt-6 space-y-3 rounded-lg border border-foreground/15 p-4">
            <p className="text-sm text-foreground/70">
              {article.status === "REVIEW"
                ? "An admin will review this. To change it, move it back to draft."
                : "This article is published. Ask an admin if something needs to change."}
            </p>
            <StatusActions id={id} version={version} buttons={buttons} />
          </div>
          <p className="mt-8 text-lg text-foreground/70">{article.summary}</p>
          {coverImage && <div className="mt-8"><CoverImage image={coverImage} /></div>}
          <div className="mt-8"><Markdown>{article.contentMd}</Markdown></div>
        </>
      )}
    </div>
  );
}
