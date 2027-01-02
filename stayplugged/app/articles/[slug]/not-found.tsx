import type { Metadata } from "next";

import { NotFoundMessage } from "@/components/not-found-message";

export const metadata: Metadata = { title: "Story not available | StayPlugged.in" };

/** Old emails keep linking to stories that were taken down. */
export default function StoryNotFound() {
  return (
    <NotFoundMessage
      title="This story isn’t available"
      body="It may have been taken down, or the link may be wrong."
    />
  );
}
