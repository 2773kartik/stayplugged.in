import Link from "next/link";

import { formatDate } from "@/lib/dates";
import { getLatestArticles } from "@/lib/published";

export default async function Home() {
  const articles = await getLatestArticles(20);

  return (
    <div className="py-12 sm:py-20">
      <section>
        {articles.length === 0 && (
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-foreground/15 px-3 py-1 text-sm text-foreground/70">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-orange-500" />
            Coming soon
          </p>
        )}
        <h1 className="text-4xl font-semibold leading-tight tracking-tight text-balance sm:text-6xl">
          Stay plugged in to what matters.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-foreground/70">
          A newsletter for curious readers. Clear, well-researched stories that
          are worth your time.
        </p>
      </section>

      {articles.length > 0 && (
        <section className="mt-16">
          <h2 className="text-xl font-semibold tracking-tight">Latest stories</h2>
          <ul className="mt-4 divide-y divide-foreground/10 border-t border-foreground/10">
            {articles.map((article) => (
              <li key={article.slug}>
                <Link href={`/articles/${article.slug}`} className="group block py-6">
                  <h3 className="text-xl font-semibold tracking-tight break-words underline-offset-4 group-hover:underline">
                    {article.title}
                  </h3>
                  <p className="mt-2 leading-7 text-foreground/70">{article.summary}</p>
                  <p className="mt-3 text-sm text-foreground/60">
                    {article.section.name}
                    {article.publishedAt && ` · ${formatDate(article.publishedAt)}`}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="mt-16 text-sm text-foreground/60">
        Made with ❤️ by Kartik Tiwari
      </footer>
    </div>
  );
}
