import type { Metadata } from "next";
import Link from "next/link";

import { prisma } from "@stayplugged/database";
import { linkClass, primaryButtonClass } from "@/components/form-styles";
import { visibleTo } from "@/lib/articles";
import { formatDateTime } from "@/lib/dates";
import { requireUser } from "@/lib/session";
import { STATUS_LABEL } from "@/lib/status-label";

export const metadata: Metadata = {
  title: "Articles | StayPlugged.in",
  robots: { index: false },
};

export default async function AdminPage() {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const articles = await prisma.article.findMany({
    where: visibleTo(user),
    select: {
      id: true,
      title: true,
      status: true,
      featured: true,
      updatedAt: true,
      section: { select: { name: true } },
      author: { select: { name: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  // Admins see what is waiting for them first.
  const waiting = isAdmin ? articles.filter((article) => article.status === "REVIEW") : [];
  const others = articles.filter((article) => !waiting.includes(article));
  const groups = [
    { heading: "Waiting for review", items: waiting },
    { heading: waiting.length > 0 ? "Everything else" : "", items: others },
  ].filter(({ items }) => items.length > 0);

  return (
    <div className="py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">{isAdmin ? "Articles" : "Your articles"}</h1>
        <div className="flex items-center gap-5">
          {isAdmin && <Link href="/admin/newsletter" className={linkClass}>Newsletter</Link>}
          {isAdmin && <Link href="/admin/sections" className={linkClass}>Sections</Link>}
          <Link href="/admin/articles/new" className={primaryButtonClass}>New article</Link>
        </div>
      </div>
      <p className="mt-2 text-sm text-foreground/70">
        Signed in as {user.email} ({isAdmin ? "admin" : "editor"})
      </p>

      {articles.length > 0 ? (
        groups.map(({ heading, items }) => (
          <section key={heading} className="mt-8">
            {heading && <h2 className="mb-3 font-medium">{heading}</h2>}
            <ul className="divide-y divide-foreground/10 border-y border-foreground/10">
              {items.map((article) => (
                <li key={article.id}>
                  <Link href={`/admin/articles/${article.id}`} className="block py-4 hover:bg-foreground/5">
                    <span className="block font-medium">{article.title}</span>
                    <span className="mt-1 block text-sm text-foreground/60">
                      {STATUS_LABEL[article.status]}{article.featured && " · On home page"} · {article.section.name} · {article.author.name} · Updated{" "}
                      {formatDateTime(article.updatedAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <p className="mt-8 rounded-xl border border-dashed border-foreground/20 px-6 py-12 text-center text-foreground/70">
          No articles yet. Start with your first draft.
        </p>
      )}
    </div>
  );
}
