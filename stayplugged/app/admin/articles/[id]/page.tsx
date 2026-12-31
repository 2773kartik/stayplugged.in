import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { prisma } from "@stayplugged/database";
import { linkClass } from "@/components/form-styles";
import { editableBy } from "@/lib/articles";
import { requireUser } from "@/lib/session";
import { ArticleForm } from "../article-form";

export const metadata: Metadata = {
  title: "Edit article | StayPlugged.in",
  robots: { index: false },
};

export default async function EditArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;

  const [article, sections] = await Promise.all([
    prisma.article.findFirst({
      where: { id, ...editableBy(user) },
      select: {
        id: true,
        title: true,
        slug: true,
        summary: true,
        contentMd: true,
        sectionId: true,
        updatedAt: true,
      },
    }),
    prisma.section.findMany({ select: { id: true, name: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  if (!article) notFound();

  const { updatedAt, ...values } = article;

  return (
    <div className="py-6 sm:py-8">
      <div className="flex justify-between">
        <Link href="/admin" className={linkClass}>All articles</Link>
        <Link href={`/admin/articles/${id}/history`} className={linkClass}>History</Link>
      </div>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Edit article</h1>
      <ArticleForm sections={sections} article={{ ...values, version: updatedAt.toISOString() }} />
    </div>
  );
}
