import "server-only";

import { cache } from "react";
import { connection } from "next/server";

import { prisma } from "@stayplugged/database";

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
    },
  }),
);

export async function getLatestArticles(limit: number) {
  await connection(); // Never query the database during a build.
  return prisma.article.findMany({
    where: PUBLISHED,
    select: {
      title: true,
      slug: true,
      summary: true,
      publishedAt: true,
      section: { select: { name: true } },
    },
    orderBy: { publishedAt: "desc" },
    take: limit,
  });
}
