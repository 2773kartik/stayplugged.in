import "server-only";

import { prisma } from "@stayplugged/database";
import { renderIssue } from "./issue-email";
import { siteUrl } from "./newsletter";

/** Renders a saved issue, or returns null if it does not exist. Callers must check that the user is an admin. */
export async function getIssueEmail(id: string, notice?: string) {
  const issue = await prisma.newsletterIssue.findUnique({
    where: { id },
    select: {
      subject: true,
      previewText: true,
      introMd: true,
      articles: {
        // A story can be taken down after it was added here.
        where: { article: { status: "PUBLISHED" } },
        select: {
          format: true,
          article: {
            select: {
              title: true,
              slug: true,
              summary: true,
              contentMd: true,
              section: { select: { name: true } },
              coverImage: { select: { url: true, smallUrl: true, alt: true, credit: true } },
            },
          },
        },
        orderBy: { displayOrder: "asc" },
      },
    },
  });
  if (!issue) return null;

  const { articles, ...rest } = issue;
  const stories = articles.map(({ format, article: { section, coverImage: cover, ...article } }) => ({
    ...article,
    format,
    section: section.name,
    cover: cover && { url: cover.smallUrl ?? cover.url, alt: cover.alt ?? "", credit: cover.credit },
  }));
  return {
    subject: issue.subject,
    // Each reader gets their own unsubscribe link when an issue is sent. There is no reader here.
    ...renderIssue({ ...rest, stories }, { siteUrl: siteUrl(), unsubscribeUrl: `${siteUrl()}/unsubscribe`, notice }),
  };
}
