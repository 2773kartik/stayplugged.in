import type { Metadata } from "next";
import Link from "next/link";

import { prisma } from "@stayplugged/database";
import { linkClass, primaryButtonClass } from "@/components/form-styles";
import { visibleTo } from "@/lib/articles";
import { formatDateTime } from "@/lib/dates";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Articles | StayPlugged.in",
  robots: { index: false },
};

const STATUS_LABEL = { DRAFT: "Draft", REVIEW: "In review", PUBLISHED: "Published" };

export default async function AdminPage() {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const articles = await prisma.article.findMany({
    where: visibleTo(user),
    select: {
      id: true,
      title: true,
      status: true,
      updatedAt: true,
      section: { select: { name: true } },
      author: { select: { name: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">{isAdmin ? "Articles" : "Your articles"}</h1>
        <div className="flex items-center gap-5">
          {isAdmin && <Link href="/admin/sections" className={linkClass}>Sections</Link>}
          <Link href="/admin/articles/new" className={primaryButtonClass}>New article</Link>
        </div>
      </div>
      <p className="mt-2 text-sm text-foreground/70">
        Signed in as {user.email} ({isAdmin ? "admin" : "editor"})
      </p>

      {articles.length > 0 ? (
        <ul className="mt-8 divide-y divide-foreground/10 border-y border-foreground/10">
          {articles.map((article) => {
            const details = (
              <>
                <span className="block font-medium">{article.title}</span>
                <span className="mt-1 block text-sm text-foreground/60">
                  {STATUS_LABEL[article.status]} · {article.section.name} · {article.author.name} · Saved{" "}
                  {formatDateTime(article.updatedAt)}
                </span>
              </>
            );
            return (
              <li key={article.id}>
                {isAdmin || article.status === "DRAFT" ? (
                  <Link href={`/admin/articles/${article.id}`} className="block py-4 hover:bg-foreground/5">
                    {details}
                  </Link>
                ) : (
                  <div className="py-4">{details}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-8 rounded-xl border border-dashed border-foreground/20 px-6 py-12 text-center text-foreground/70">
          No articles yet. Start with your first draft.
        </p>
      )}
    </div>
  );
}
