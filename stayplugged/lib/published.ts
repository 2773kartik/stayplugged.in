import "server-only";

import { cache } from "react";
import { connection } from "next/server";

import { prisma } from "@stayplugged/database";
import { MAX_FEATURED } from "./articles";

// Everything readers can see goes through this file, so drafts cannot leak from a page that forgets the filter.
const PUBLISHED = { status: "PUBLISHED" } as const;

/** Cached per request, because the page and its metadata both need it. */
export const getPublishedArticle = cache((slug: string) =>
  prisma.article.findFirst({
    where: { slug, ...PUBLISHED },
    select: {
      title: true,
      slug: true,
      summary: true,
      contentMd: true,
      publishedAt: true,
      section: { select: { name: true } },
      author: { select: { name: true } },
      coverImage: { select: { url: true, alt: true, credit: true, width: true, height: true } },
    },
  }),
);

const SUMMARY = {
  title: true,
  slug: true,
  summary: true,
  publishedAt: true,
  section: { select: { name: true } },
  coverImage: { select: { smallUrl: true } },
} as const;

const NEWEST_FIRST = { publishedAt: "desc" } as const;

export async function getAllStories() {
  await connection(); // Never query the database during a build.
  return prisma.article.findMany({ where: PUBLISHED, select: SUMMARY, orderBy: NEWEST_FIRST });
}

export type StorySummary = Awaited<ReturnType<typeof getAllStories>>[number];

/**
 * The featured stories, or the newest ones when none are featured. Read on every visit, so a reload shows changes.
 * Null when the database cannot be reached: the home page should still load without its stories.
 */
export async function getHomeStories(): Promise<StorySummary[] | null> {
  await connection();
  try {
    const query = { select: SUMMARY, orderBy: NEWEST_FIRST, take: MAX_FEATURED };
    const featured = await prisma.article.findMany({ ...query, where: { ...PUBLISHED, featured: true } });
    return featured.length > 0 ? featured : await prisma.article.findMany({ ...query, where: PUBLISHED });
  } catch (error) {
    console.error("Could not load the home page stories", error);
    return null;
  }
}
