import Link from "next/link";

import { StoryList } from "@/components/story-list";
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
          <h2 className="text-xl font-semibold tracking-tight">Stories</h2>
          <StoryList stories={stories} />
          <Link href="/articles" className="text-sm font-medium underline underline-offset-4">All stories</Link>
        </section>
      )}

      <footer className="mt-16 text-sm text-foreground/60">
        Made with ❤️ by Kartik Tiwari
      </footer>
    </div>
  );
}
