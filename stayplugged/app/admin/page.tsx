import type { Metadata } from "next";

import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Admin | StayPlugged.in",
  robots: { index: false },
};

export default async function AdminPage() {
  const user = await requireUser();

  return (
    <div className="py-8 sm:py-12">
      <h1 className="text-3xl font-semibold tracking-tight">
        Hello, {user.name}
      </h1>
      <p className="mt-2 text-sm text-foreground/70">
        Signed in as {user.email} ({user.role === "ADMIN" ? "admin" : "editor"})
      </p>

      <section className="mt-10 rounded-xl border border-dashed border-foreground/20 px-6 py-12 text-center">
        <h2 className="font-medium">Nothing to manage yet</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-foreground/70">
          Writing, reviewing and publishing articles will happen here.
        </p>
      </section>
    </div>
  );
}
