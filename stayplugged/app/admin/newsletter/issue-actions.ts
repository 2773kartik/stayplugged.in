"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { prisma } from "@stayplugged/database";
import { getIssueEmail } from "@/lib/issues";
import { sendLogged } from "@/lib/newsletter";
import { takeAttempt } from "@/lib/rate-limit";
import { getCurrentUser, requireAdmin } from "@/lib/session";

const LIMITS = { subject: 150, previewText: 200, introMd: 20_000, stories: 20 };

export type IssueInput = {
  /** Absent when creating. */
  id?: string;
  /** `updatedAt` of the copy being edited, so a stale tab cannot overwrite newer work. */
  version?: string;
  subject: string;
  previewText: string;
  introMd: string;
  /** In the order they appear in the email. */
  stories: { id: string; format: "SUMMARY" | "FULL" }[];
};

export type IssueResult = { ok: true; id: string; version: string } | { ok: false; error: string };

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

function readStories(value: unknown) {
  if (!Array.isArray(value) || value.length > LIMITS.stories) return null;
  const stories: IssueInput["stories"] = [];
  for (const item of value) {
    const { id, format } = (item ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || (format !== "SUMMARY" && format !== "FULL")) return null;
    if (stories.some((story) => story.id === id)) return null;
    stories.push({ id, format });
  }
  return stories;
}

export async function saveIssue(input: IssueInput): Promise<IssueResult> {
  // Reported as an error, not a redirect, so the writer keeps their unsaved text.
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") return fail("Only admins can write issues. Sign in from another tab, then save again.");

  const raw = (input ?? {}) as Record<string, unknown>;
  const text = (key: string) => (typeof raw[key] === "string" ? (raw[key] as string) : "");
  const id = text("id");
  // Both become single lines in an inbox.
  const subject = text("subject").replace(/\s+/g, " ").trim();
  const previewText = text("previewText").replace(/\s+/g, " ").trim() || null;
  const introMd = text("introMd");
  const stories = readStories(raw.stories);

  if (!subject) return fail("Add a subject before saving.");
  if (subject.length > LIMITS.subject) return fail(`Keep the subject under ${LIMITS.subject} characters.`);
  if ((previewText ?? "").length > LIMITS.previewText) return fail(`Keep the inbox preview under ${LIMITS.previewText} characters.`);
  if (introMd.length > LIMITS.introMd) return fail("The introduction is too long to save.");
  if (!stories) return fail(`Choose up to ${LIMITS.stories} different stories.`);

  const ids = stories.map((story) => story.id);
  const published = await prisma.article.count({ where: { id: { in: ids }, status: "PUBLISHED" } });
  if (published !== ids.length) return fail("One of the stories is not published any more. Remove it, then save.");

  const updatedAt = new Date();
  const data = { subject, previewText, introMd, updatedAt };
  const rows = stories.map((story, displayOrder) => ({ articleId: story.id, format: story.format, displayOrder }));
  let savedId = id;
  if (id) {
    const version = new Date(text("version"));
    if (Number.isNaN(version.getTime())) return fail("Reload the page and try again.");
    const saved = await prisma.$transaction(async (tx) => {
      const { count } = await tx.newsletterIssue.updateMany({ where: { id, status: "DRAFT", updatedAt: version }, data });
      if (count === 0) return false;
      await tx.newsletterArticle.deleteMany({ where: { newsletterId: id } });
      await tx.newsletterArticle.createMany({ data: rows.map((row) => ({ ...row, newsletterId: id })) });
      return true;
    });
    if (!saved) return fail("This issue was changed somewhere else. Copy your text, reload the page, then add it again.");
  } else {
    const created = await prisma.newsletterIssue.create({
      data: { ...data, status: "DRAFT", createdById: user.id, articles: { create: rows } },
      select: { id: true },
    });
    savedId = created.id;
  }

  revalidatePath("/admin/newsletter", "layout");
  return { ok: true, id: savedId, version: updatedAt.toISOString() };
}

/** Emails the saved issue to the admin who asked, and to nobody else. */
export async function sendTest(id: string): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") return fail("Only admins can send tests. Sign in again.");
  const admin = typeof id === "string" && (await prisma.user.findUnique({ where: { id: user.id }, select: { email: true } }));
  const email = admin && (await getIssueEmail(id, "This is a test. The unsubscribe link only works in the real issue."));
  if (!admin || !email) return fail("Reload the page and try again.");

  // Together with the confirmation limit, this stays under the email provider's 100 an hour.
  if (!(await takeAttempt([{ key: "issue-test", max: 10, windowMs: 60 * 60_000 }]))) {
    return fail("That is 10 tests in an hour. Try again later, so signup emails are not held up.");
  }
  try {
    await sendLogged(null, "TEST", {
      to: admin.email,
      subject: `[Test] ${email.subject}`,
      text: email.text,
      html: email.html,
    });
  } catch (error) {
    console.error("Could not send a test issue", error);
    return fail("The test could not be sent. The reason is on the Newsletter page, under Latest failures.");
  }
  return { ok: true, message: `Test sent to ${admin.email}.` };
}

export async function deleteIssue(formData: FormData) {
  await requireAdmin();
  const id = formData.get("id");
  if (typeof id === "string") await prisma.newsletterIssue.deleteMany({ where: { id, status: "DRAFT" } });
  revalidatePath("/admin/newsletter", "layout");
  redirect("/admin/newsletter");
}
