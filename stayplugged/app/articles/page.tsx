import type { Metadata } from "next";

import { StoryList } from "@/components/story-list";
import { getAllStories } from "@/lib/published";

export const metadata: Metadata = {
  title: "All stories | StayPlugged.in",
  description: "Every story published on StayPlugged.in.",
  alternates: { canonical: "/articles" },
};

export default async function AllStoriesPage() {
  const stories = await getAllStories();

  return (
    <div className="py-8 sm:py-14">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">All stories</h1>
      {stories.length > 0 ? (
        <StoryList stories={stories} />
      ) : (
        <p className="mt-4 text-foreground/70">Nothing published yet. Check back soon.</p>
      )}
    </div>
  );
}
