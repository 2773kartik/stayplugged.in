"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { prisma } from "@stayplugged/database";
import { canFeature, canMove, editableBy, isMove, MAX_FEATURED, missingForReview, MOVES, visibleTo, type Move } from "@/lib/articles";
import { getCurrentUser, requireUser } from "@/lib/session";
import { SLUG_PATTERN, slugOrRandom } from "@/lib/slug";

const LIMITS = { title: 200, slug: 100, summary: 500, contentMd: 200_000, coverAlt: 300, coverCredit: 200 };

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
  /** Empty for no cover. */
  coverImageId: string;
  coverAlt: string;
  coverCredit: string;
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
  const coverImageId = text("coverImageId") || null;
  const cover = coverImageId ? { alt: text("coverAlt").trim(), credit: text("coverCredit").trim() || null } : null;
  let slug = text("slug").trim();

  if (!title) return fail("Add a title before saving.");
  if (title.length > LIMITS.title) return fail(`Keep the title under ${LIMITS.title} characters.`);
  if (summary.length > LIMITS.summary) return fail(`Keep the summary under ${LIMITS.summary} characters.`);
  if (contentMd.length > LIMITS.contentMd) return fail("This article is too long to save.");
  if (slug && (slug.length > LIMITS.slug || !SLUG_PATTERN.test(slug))) {
    return fail("The web address can only use lowercase letters, numbers and single hyphens.");
  }
  if (cover && (cover.alt.length > LIMITS.coverAlt || (cover.credit ?? "").length > LIMITS.coverCredit)) {
    return fail("The cover image description or credit is too long.");
  }
  const section = sectionId && (await prisma.section.findUnique({ where: { id: sectionId }, select: { id: true } }));
  if (!section) return fail("Choose a section.");

  if (coverImageId) {
    // Only an image this person uploaded, or the cover the article already has.
    const allowed = await prisma.image.findFirst({
      where: {
        id: coverImageId,
        smallUrl: { not: null },
        OR: [{ uploadedById: user.id }, ...(id ? [{ coverFor: { some: { id, ...editableBy(user) } } }] : [])],
      },
      select: { id: true },
    });
    if (!allowed) return fail("Add the cover image again, then save.");
  }

  slug ||= await freeSlug(title, id);
  const updatedAt = new Date();
  const data = { title, slug, summary, contentMd, sectionId, coverImageId, updatedAt };

  try {
    let savedId = id;
    if (id) {
      const current = await prisma.article.findFirst({
        where: { id, ...editableBy(user) },
        select: { contentMd: true, slug: true, status: true, publishedAt: true },
      });
      if (!current) return fail("You cannot edit this article.");
      if (current.status !== "DRAFT") {
        const missing = missingForReview({ summary, contentMd, coverImage: cover });
        if (missing) return fail(`${missing} Only drafts can be saved without it.`);
      }
      // Also after a take-down, so shared links work again if it is republished.
      if (current.publishedAt && slug !== current.slug) {
        return fail("The web address cannot change once an article has been published, because links to it would break.");
      }

      const version = new Date(text("version"));
      if (Number.isNaN(version.getTime())) return fail("Reload the page and try again.");

      const saved = await prisma.$transaction(async (tx) => {
        const { count } = await tx.article.updateMany({ where: { id, updatedAt: version, ...editableBy(user) }, data });
        if (count === 0) return false;
        if (current.contentMd !== contentMd) {
          await tx.articleRevision.create({ data: { articleId: id, editorId: user.id, contentMd } });
        }
        if (coverImageId && cover) await tx.image.update({ where: { id: coverImageId }, data: cover });
        return true;
      });
      if (!saved) {
        return fail("This article was changed somewhere else. Copy your text, reload the page, then add it again.");
      }
    } else {
      savedId = await prisma.$transaction(async (tx) => {
        const created = await tx.article.create({
          data: {
            ...data,
            status: "DRAFT",
            authorId: user.id,
            revisions: { create: { editorId: user.id, contentMd } },
          },
          select: { id: true },
        });
        if (coverImageId && cover) await tx.image.update({ where: { id: coverImageId }, data: cover });
        return created.id;
      });
    }

    revalidatePath("/admin", "layout");
    return { ok: true, id: savedId, version: updatedAt.toISOString(), slug };
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Another article already uses that web address.");
    throw error;
  }
}

export type StatusInput = { id: string; version: string; move: Move };
export type StatusResult = { ok: true; version: string } | { ok: false; error: string };

/** Submits, returns, publishes or takes down an article. The only place an existing article's status changes. */
export async function changeStatus(input: StatusInput): Promise<StatusResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "You are signed out. Sign in again." };

  const { id, version: rawVersion, move } = (input ?? {}) as Record<string, unknown>;
  const version = new Date(typeof rawVersion === "string" ? rawVersion : "");
  if (typeof id !== "string" || !isMove(move) || Number.isNaN(version.getTime())) {
    return { ok: false, error: "Reload the page and try again." };
  }

  const article = await prisma.article.findFirst({
    where: { id, ...visibleTo(user) },
    select: { authorId: true, status: true, summary: true, contentMd: true, publishedAt: true, coverImage: { select: { alt: true } } },
  });
  if (!article || !canMove(user, article, move)) {
    return { ok: false, error: "You cannot do that to this article. Reload the page to see its current status." };
  }
  const missing = MOVES[move].to === "DRAFT" ? null : missingForReview(article);
  if (missing) return { ok: false, error: missing };

  const { from, to } = MOVES[move];
  const updatedAt = new Date();
  // Matching the version means an admin publishes exactly the text they were looking at.
  const { count } = await prisma.article.updateMany({
    where: { id, status: from, updatedAt: version },
    data: {
      status: to,
      updatedAt,
      // Republishing keeps the first publication date, but an admin has to feature the article again.
      ...(to === "PUBLISHED" ? { publishedAt: article.publishedAt ?? updatedAt } : { featured: false }),
    },
  });
  if (count === 0) return { ok: false, error: "This article just changed. Reload the page and check it first." };

  revalidatePath("/admin", "layout");
  return { ok: true, version: updatedAt.toISOString() };
}

/** Adds a published article to the home page, or removes it. */
export async function setFeatured(input: { id: string; featured: boolean }): Promise<{ error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "You are signed out. Sign in again." };

  const { id, featured } = (input ?? {}) as Record<string, unknown>;
  if (typeof id !== "string" || typeof featured !== "boolean") return { error: "Reload the page and try again." };

  const article = await prisma.article.findFirst({
    where: { id, ...visibleTo(user) },
    select: { status: true, updatedAt: true },
  });
  if (!article || !canFeature(user, article)) return { error: "Only admins can feature articles, once published." };

  if (featured) {
    const others = await prisma.article.count({ where: { featured: true, status: "PUBLISHED", NOT: { id } } });
    if (others >= MAX_FEATURED) {
      return { error: `The home page already features ${MAX_FEATURED} stories. Remove one first.` };
    }
  }

  // Keeps `updatedAt`, because the text did not change and an open editor must still be able to save.
  const { updatedAt } = article;
  const { count } = await prisma.article.updateMany({
    where: { id, status: "PUBLISHED", updatedAt },
    data: { featured, updatedAt },
  });
  if (count === 0) return { error: "This article just changed. Please try again." };

  revalidatePath("/admin", "layout");
  return {};
}

/** Makes an old revision the current text. The text it replaces is already a revision, so nothing is lost. */
export async function restoreRevision(formData: FormData) {
  const user = await requireUser();
  const revisionId = formData.get("revisionId");
  if (typeof revisionId !== "string") return;

  const revision = await prisma.articleRevision.findFirst({
    where: { id: revisionId, article: editableBy(user) },
    select: { articleId: true, contentMd: true, article: { select: { status: true } } },
  });
  if (!revision) redirect("/admin");

  const { articleId, contentMd, article } = revision;
  if (article.status !== "DRAFT" && !contentMd.trim()) return;
  await prisma.$transaction(async (tx) => {
    // Checked again here, in case the article was submitted a moment ago.
    const { count } = await tx.article.updateMany({
      where: { id: articleId, status: article.status, ...editableBy(user) },
      data: { contentMd },
    });
    if (count) await tx.articleRevision.create({ data: { articleId, editorId: user.id, contentMd } });
  });

  revalidatePath("/admin", "layout");
  redirect(`/admin/articles/${articleId}`);
}
