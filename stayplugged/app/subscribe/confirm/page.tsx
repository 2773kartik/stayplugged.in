import type { Metadata } from "next";

import { TokenForm } from "@/components/token-form";
import { confirm } from "../actions";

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
      <TokenForm
        action={confirm}
        token={typeof token === "string" ? token : ""}
        before={{
          title: "Confirm your subscription",
          body: "Press the button to start getting the StayPlugged newsletter.",
        }}
        after={{
          title: "You’re subscribed",
          body: "Thanks for joining. The next issue will land in your inbox.",
        }}
        button="Confirm"
        pendingButton="Confirming..."
      />
    </div>
  );
}
