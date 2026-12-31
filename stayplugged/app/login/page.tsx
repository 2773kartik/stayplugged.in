import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Sign in | StayPlugged.in",
  robots: { index: false },
};

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/admin");

  return (
    <div className="mx-auto w-full max-w-sm py-12 sm:py-20">
      <span aria-hidden="true" className="block h-1 w-10 rounded-full bg-orange-500" />
      <h1 className="mt-6 text-3xl font-semibold tracking-tight">
        Welcome back
      </h1>
      <p className="mt-2 text-foreground/70">
        Sign in to write and manage stories.
      </p>

      <LoginForm />
    </div>
  );
}
