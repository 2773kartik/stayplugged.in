import Link from "next/link";

import { StoryCard } from "@/components/story-card";
import { StoryRow } from "@/components/story-row";
import { signupSiteKey } from "@/lib/newsletter";
import { getHomeStories } from "@/lib/published";
import { SignupForm } from "./subscribe/signup-form";

export default async function Home() {
  const stories = await getHomeStories();
  const siteKey = signupSiteKey();

  return (
    <div className="py-12 sm:py-20">
      <section>
        {stories?.length === 0 && (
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
        {siteKey && <SignupForm siteKey={siteKey} />}
      </section>

      {stories && stories.length > 0 && (
        <section className="mt-16">
          <StoryRow title="Stories">
            {stories.map((story) => (
              <li key={story.slug}><StoryCard story={story} /></li>
            ))}
          </StoryRow>
          <Link href="/articles" className="mt-4 inline-block text-sm font-medium underline underline-offset-4">All stories</Link>
        </section>
      )}

      <footer className="mt-16 text-sm text-foreground/60">
        Made with ❤️ by Kartik Tiwari
      </footer>
    </div>
  );
}
