import Link from "next/link";

import { formatDate } from "@/lib/dates";
import type { StorySummary } from "@/lib/published";

export function StoryList({ stories }: { stories: StorySummary[] }) {
  return (
    <ul className="mt-4 divide-y divide-foreground/10 border-t border-foreground/10">
      {stories.map((story) => (
        <li key={story.slug}>
          <Link href={`/articles/${story.slug}`} className="group block py-6">
            <h3 className="text-xl font-semibold tracking-tight break-words underline-offset-4 group-hover:underline">
              {story.title}
            </h3>
            <p className="mt-2 leading-7 text-foreground/70">{story.summary}</p>
            <p className="mt-3 text-sm text-foreground/60">
              {story.section.name}
              {story.publishedAt && ` · ${formatDate(story.publishedAt)}`}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
