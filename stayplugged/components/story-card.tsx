import Link from "next/link";

import { formatDate } from "@/lib/dates";
import type { StorySummary } from "@/lib/published";

// Full class names, because Tailwind only finds classes written out in the source.
const COLOURS = [
  "from-orange-200 to-rose-300 dark:from-orange-900 dark:to-rose-950",
  "from-sky-200 to-indigo-300 dark:from-sky-900 dark:to-indigo-950",
  "from-emerald-200 to-teal-300 dark:from-emerald-900 dark:to-teal-950",
  "from-violet-200 to-fuchsia-300 dark:from-violet-900 dark:to-fuchsia-950",
  "from-amber-200 to-orange-300 dark:from-amber-900 dark:to-orange-950",
];

/** Always the same colour for the same section. */
function colourFor(section: string) {
  let sum = 0;
  for (const char of section) sum += char.codePointAt(0)!;
  return COLOURS[sum % COLOURS.length];
}

export function StoryCard({ story }: { story: StorySummary }) {
  return (
    <Link
      href={`/articles/${story.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-foreground/10 outline-none transition-colors hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-orange-500"
    >
      {/* The colour shows when there is no cover, and while one loads. */}
      <div className={`relative flex aspect-video items-end bg-linear-to-br p-3 ${colourFor(story.section.name)}`}>
        {story.coverImage?.smallUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- already resized before upload
          <img src={story.coverImage.smallUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        )}
        <span className="relative max-w-full truncate rounded-full bg-background/85 px-2.5 py-1 text-xs font-medium">
          {story.section.name}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-3 text-lg font-semibold leading-snug tracking-tight break-words underline-offset-4 group-hover:underline">
          {story.title}
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-6 break-words text-foreground/70">{story.summary}</p>
        {story.publishedAt && (
          <p className="mt-auto pt-4 text-sm text-foreground/60">{formatDate(story.publishedAt)}</p>
        )}
      </div>
    </Link>
  );
}
