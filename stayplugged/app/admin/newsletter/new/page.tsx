import type { Metadata } from "next";
import Link from "next/link";

import { linkClass } from "@/components/form-styles";
import { imagesConfigured } from "@/lib/image-storage";
import { requireAdmin } from "@/lib/session";
import { IssueForm } from "../issue-form";
import { getAvailableStories } from "../stories";

export const metadata: Metadata = {
  title: "New issue | StayPlugged.in",
  robots: { index: false },
};

export default async function NewIssuePage() {
  await requireAdmin();

  return (
    <div className="py-6 sm:py-8">
      <Link href="/admin/newsletter" className={linkClass}>Newsletter</Link>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">New issue</h1>
      <IssueForm available={await getAvailableStories()} canUpload={imagesConfigured()} />
    </div>
  );
}
