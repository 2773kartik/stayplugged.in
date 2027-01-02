import type { Metadata } from "next";
import Link from "next/link";

import { prisma } from "@stayplugged/database";
import { linkClass } from "@/components/form-styles";
import { imagesConfigured } from "@/lib/image-storage";
import { requireUser } from "@/lib/session";
import { ArticleForm } from "../article-form";

export const metadata: Metadata = {
  title: "New article | StayPlugged.in",
  robots: { index: false },
};

export default async function NewArticlePage() {
  const user = await requireUser();
  const sections = await prisma.section.findMany({
    select: { id: true, name: true },
    orderBy: { sortOrder: "asc" },
  });

  return (
    <div className="py-6 sm:py-8">
      <Link href="/admin" className={linkClass}>All articles</Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">New article</h1>
      {sections.length > 0 ? (
        <ArticleForm sections={sections} canUpload={imagesConfigured()} />
      ) : (
        <p className="mt-6 text-foreground/70">
          Every article needs a section, and there are none yet.{" "}
          {user.role === "ADMIN" ? (
            <Link href="/admin/sections" className="underline underline-offset-4">Add a section</Link>
          ) : (
            "Ask an admin to add one."
          )}
        </p>
      )}
    </div>
  );
}
