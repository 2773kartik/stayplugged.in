import type { Metadata } from "next";
import Link from "next/link";

import { prisma } from "@stayplugged/database";
import { linkClass } from "@/components/form-styles";
import { requireAdmin } from "@/lib/session";
import { SectionForm } from "./section-form";

export const metadata: Metadata = {
  title: "Sections | StayPlugged.in",
  robots: { index: false },
};

export default async function SectionsPage() {
  await requireAdmin();
  const sections = await prisma.section.findMany({
    select: { id: true, name: true },
    orderBy: { sortOrder: "asc" },
  });

  return (
    <div className="max-w-md py-6 sm:py-8">
      <Link href="/admin" className={linkClass}>All articles</Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Sections</h1>
      <p className="mt-2 text-sm text-foreground/70">Each article belongs to one section.</p>
      <ul className="mt-8 space-y-3">
        {sections.map((section) => (
          <li key={section.id}><SectionForm section={section} /></li>
        ))}
      </ul>
      <div className="mt-8 border-t border-foreground/10 pt-8"><SectionForm /></div>
    </div>
  );
}
