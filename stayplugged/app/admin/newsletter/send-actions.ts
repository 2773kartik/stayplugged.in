"use server";

import { revalidatePath } from "next/cache";

import { type BatchResult, getProgress, type Progress, requeue, sendBatch, sendingConfigured, startIssue } from "@/lib/issue-sending";
import { getCurrentUser } from "@/lib/session";

const NOT_ADMIN = "Only admins can send issues. Sign in again, then press Continue.";

async function isAdmin() {
  return (await getCurrentUser())?.role === "ADMIN";
}

/** Starts sending to every reader. `seenHash` comes from the preview the admin was looking at. */
export async function startSending(id: string, seenHash: string): Promise<{ error?: string }> {
  if (!(await isAdmin())) return { error: "Only admins can send issues. Sign in again." };
  if (typeof id !== "string" || typeof seenHash !== "string") return { error: "Reload the page and try again." };
  if (!sendingConfigured()) return { error: "Email is not set up." };
  const error = await startIssue(id, seenHash);
  if (error) return { error };
  revalidatePath("/admin/newsletter", "layout");
  return {};
}

/** The admin page calls this again and again while it is open. Nothing is sent when nobody calls it. */
export async function sendNext(id: string): Promise<BatchResult & { progress?: Progress }> {
  if (!(await isAdmin())) return { done: false, stopped: NOT_ADMIN };
  if (typeof id !== "string") return { done: false, stopped: "Reload the page and try again." };
  const result = await sendBatch(id);
  return { ...result, progress: await getProgress(id) };
}

export async function retry(id: string, status: "FAILED" | "UNSURE"): Promise<{ error?: string; progress?: Progress }> {
  if (!(await isAdmin())) return { error: NOT_ADMIN };
  if (typeof id !== "string" || (status !== "FAILED" && status !== "UNSURE")) return { error: "Reload the page and try again." };
  await requeue(id, status);
  return { progress: await getProgress(id) };
}
