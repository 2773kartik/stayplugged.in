import "server-only";

import { createHash } from "node:crypto";

import { prisma } from "@stayplugged/database";
import { renderIssue } from "./issue-email";
import { siteUrl } from "./newsletter";

/** Stands in for the unsubscribe link until each reader's own is known. */
export const UNSUBSCRIBE_PLACEHOLDER = "{{unsubscribe-link}}";

/** Renders a saved issue, or returns null if it does not exist. Callers must check that the user is an admin. */
export async function getIssueEmail(id: string, notice?: string, unsubscribeUrl = `${siteUrl()}/unsubscribe`) {
  const issue = await prisma.newsletterIssue.findUnique({
    where: { id },
    select: {
      subject: true,
      previewText: true,
      introMd: true,
      updatedAt: true,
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

  const { articles, updatedAt, ...rest } = issue;
  const stories = articles.map(({ format, article: { section, coverImage: cover, ...article } }) => ({
    ...article,
    format,
    section: section.name,
    cover: cover && { url: cover.smallUrl ?? cover.url, alt: cover.alt ?? "", credit: cover.credit },
  }));
  return {
    subject: issue.subject,
    updatedAt,
    stories: stories.length,
    ...renderIssue({ ...rest, stories }, { siteUrl: siteUrl(), unsubscribeUrl, notice }),
  };
}

/** Changes whenever the email does, so an admin only sends what they were looking at. */
export function emailHash(html: string) {
  return createHash("sha256").update(html).digest("hex");
}
