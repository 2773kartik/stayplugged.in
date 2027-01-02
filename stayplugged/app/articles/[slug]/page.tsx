import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CoverImage } from "@/components/cover-image";
import { Markdown } from "@/components/markdown";
import { formatDate } from "@/lib/dates";
import { getPublishedArticle } from "@/lib/published";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = await getPublishedArticle(slug);
  if (!article) notFound();

  const url = `/articles/${article.slug}`;
  const cover = article.coverImage;
  const images = cover ? [{ url: cover.url, width: cover.width, height: cover.height, alt: cover.alt ?? "" }] : undefined;
  return {
    title: `${article.title} | StayPlugged.in`,
    description: article.summary,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      siteName: "StayPlugged.in",
      title: article.title,
      description: article.summary,
      url,
      publishedTime: article.publishedAt?.toISOString(),
      authors: [article.author.name],
      section: article.section.name,
      images,
    },
    twitter: { card: cover ? "summary_large_image" : "summary", title: article.title, description: article.summary, images },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = await getPublishedArticle(slug);
  if (!article) notFound();

  return (
    <article className="mx-auto max-w-2xl py-8 sm:py-14">
      <p className="text-sm font-medium text-orange-700 dark:text-orange-400">{article.section.name}</p>
      <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-balance break-words sm:text-5xl">
        {article.title}
      </h1>
      <p className="mt-5 text-lg leading-8 text-foreground/70">{article.summary}</p>
      <p className="mt-6 border-b border-foreground/10 pb-6 text-sm text-foreground/70">
        By {article.author.name}
        {article.publishedAt && (
          <>
            {" · "}
            <time dateTime={article.publishedAt.toISOString()}>{formatDate(article.publishedAt)}</time>
          </>
        )}
      </p>
      {article.coverImage && <div className="mt-8"><CoverImage image={article.coverImage} /></div>}
      <div className="mt-8 text-lg">
        <Markdown>{article.contentMd}</Markdown>
      </div>
    </article>
  );
}
