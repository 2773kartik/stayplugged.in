import type { Metadata } from "next";

import { NotFoundMessage } from "@/components/not-found-message";

export const metadata: Metadata = { title: "Page not found | StayPlugged.in" };

export default function NotFound() {
  return <NotFoundMessage title="We can’t find that page" body="The link may be wrong, or the page may have moved." />;
}
