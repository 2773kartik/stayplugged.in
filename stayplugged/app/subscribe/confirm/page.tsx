import type { Metadata } from "next";

import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = {
  title: "Confirm your subscription | StayPlugged.in",
  robots: { index: false },
  referrer: "no-referrer", // The address holds the token.
};

// Opening this page changes nothing: email scanners open links, so only the button confirms.
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;

  return (
    <div className="mx-auto max-w-md py-12 sm:py-20">
      <ConfirmForm token={typeof token === "string" ? token : ""} />
    </div>
  );
}
