import "server-only";

import { redirect } from "next/navigation";

import { auth } from "@/auth";

/** The signed-in user, or null. Sessions issued before roles were stored count as signed out. */
export async function getCurrentUser() {
  const user = (await auth())?.user;
  return user?.role ? { ...user, role: user.role } : null;
}

/** For pages that need a signed-in user. Call it in every page, not only in a layout. */
export async function requireUser() {
  return (await getCurrentUser()) ?? redirect("/login");
}
