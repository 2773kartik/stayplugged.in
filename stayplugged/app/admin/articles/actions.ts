"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { prisma } from "@stayplugged/database";
import { editableBy } from "@/lib/articles";
import { getCurrentUser, requireUser } from "@/lib/session";
import { SLUG_PATTERN, slugOrRandom } from "@/lib/slug";

const LIMITS = { title: 200, slug: 100, summary: 500, contentMd: 200_000 };

export type ArticleInput = {
  /** Absent when creating. */
  id?: string;
  /** `updatedAt` of the copy being edited, so a stale tab cannot overwrite newer work. */
  version?: string;
  title: string;
  slug: string;
  summary: string;
  contentMd: string;
  sectionId: string;
};

export type SaveResult =
  | { ok: true; id: string; version: string; slug: string }
  | { ok: false; error: string };

const fail = (error: string): SaveResult => ({ ok: false, error });

function isUniqueViolation(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "P2002";
}

async function freeSlug(title: string, ownId?: string) {
  const base = slugOrRandom(title, "article");
  const taken = await prisma.article.findMany({
    where: { slug: { startsWith: base }, NOT: { id: ownId ?? "" } },
    select: { slug: true },
  });
  const slugs = new Set(taken.map((article) => article.slug));
  let slug = base;
  for (let n = 2; slugs.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

export async function saveArticle(input: ArticleInput): Promise<SaveResult> {
  // Reported as an error, not a redirect, so the writer keeps their unsaved text.
  const user = await getCurrentUser();
  if (!user) return fail("You are signed out. Sign in from another tab, then save again.");

  // Server actions are public endpoints: the TypeScript type guarantees nothing.
  const raw = (input ?? {}) as Record<string, unknown>;
  const text = (key: string) => (typeof raw[key] === "string" ? (raw[key] as string) : "");
  const id = text("id");
  const title = text("title").trim();
  const summary = text("summary").trim();
  const contentMd = text("contentMd");
  const sectionId = text("sectionId");
  let slug = text("slug").trim();

  if (!title) return fail("Add a title before saving.");
  if (title.length > LIMITS.title) return fail(`Keep the title under ${LIMITS.title} characters.`);
  if (summary.length > LIMITS.summary) return fail(`Keep the summary under ${LIMITS.summary} characters.`);
  if (contentMd.length > LIMITS.contentMd) return fail("This article is too long to save.");
  if (slug && (slug.length > LIMITS.slug || !SLUG_PATTERN.test(slug))) {
    return fail("The web address can only use lowercase letters, numbers and single hyphens.");
  }
  const section = sectionId && (await prisma.section.findUnique({ where: { id: sectionId }, select: { id: true } }));
  if (!section) return fail("Choose a section.");

  slug ||= await freeSlug(title, id);
  const updatedAt = new Date();
  const data = { title, slug, summary, contentMd, sectionId, updatedAt };

  try {
    let savedId = id;
    if (id) {
      const current = await prisma.article.findFirst({
        where: { id, ...editableBy(user) },
        select: { contentMd: true },
      });
      if (!current) return fail("You cannot edit this article.");

      const version = new Date(text("version"));
      if (Number.isNaN(version.getTime())) return fail("Reload the page and try again.");

      const saved = await prisma.$transaction(async (tx) => {
        const { count } = await tx.article.updateMany({ where: { id, updatedAt: version }, data });
        if (count === 0) return false;
        if (current.contentMd !== contentMd) {
          await tx.articleRevision.create({ data: { articleId: id, editorId: user.id, contentMd } });
        }
        return true;
      });
      if (!saved) {
        return fail("This article was changed somewhere else. Copy your text, reload the page, then add it again.");
      }
    } else {
      const created = await prisma.article.create({
        data: {
          ...data,
          status: "DRAFT",
          authorId: user.id,
          revisions: { create: { editorId: user.id, contentMd } },
        },
        select: { id: true },
      });
      savedId = created.id;
    }

    revalidatePath("/admin", "layout");
    return { ok: true, id: savedId, version: updatedAt.toISOString(), slug };
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Another article already uses that web address.");
    throw error;
  }
}

/** Makes an old revision the current text. The text it replaces is already a revision, so nothing is lost. */
export async function restoreRevision(formData: FormData) {
  const user = await requireUser();
  const revisionId = formData.get("revisionId");
  if (typeof revisionId !== "string") return;

  const revision = await prisma.articleRevision.findFirst({
    where: { id: revisionId, article: editableBy(user) },
    select: { articleId: true, contentMd: true },
  });
  if (!revision) redirect("/admin");

  const { articleId, contentMd } = revision;
  await prisma.$transaction([
    prisma.article.update({ where: { id: articleId }, data: { contentMd } }),
    prisma.articleRevision.create({ data: { articleId, editorId: user.id, contentMd } }),
  ]);

  revalidatePath("/admin", "layout");
  redirect(`/admin/articles/${articleId}`);
}
