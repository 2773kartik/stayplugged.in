import "server-only";

import { prisma } from "@stayplugged/database";

export const STORY = { id: true, title: true, status: true, section: { select: { name: true } } } as const;

export function toStory({ id, title, status, section }: { id: string; title: string; status: string; section: { name: string } }) {
  return { id, title, section: section.name, published: status === "PUBLISHED" };
}

/** The newest published stories, for the "Add a story" list. */
export async function getAvailableStories() {
  const articles = await prisma.article.findMany({
    where: { status: "PUBLISHED" },
    select: STORY,
    orderBy: { publishedAt: "desc" },
    take: 100,
  });
  return articles.map(toStory);
}
