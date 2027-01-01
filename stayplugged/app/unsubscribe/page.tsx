import type { Metadata } from "next";

import { TokenForm } from "@/components/token-form";
import { confirmUnsubscribe } from "./actions";

export const metadata: Metadata = {
  title: "Unsubscribe | StayPlugged.in",
  robots: { index: false },
  // Keeps the token in the address from other sites. "no-referrer" would break the form without JavaScript.
  referrer: "same-origin",
};

// Opening this page changes nothing: email scanners open links, so only the button unsubscribes.
export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;

  return (
    <div className="mx-auto max-w-md py-12 sm:py-20">
      <TokenForm
        action={confirmUnsubscribe}
        token={typeof token === "string" ? token : ""}
        before={{ title: "Unsubscribe", body: "Press the button to stop getting the StayPlugged newsletter." }}
        after={{
          title: "You’re unsubscribed",
          body: "You will not get any more issues. You can sign up again from the home page at any time.",
        }}
        button="Unsubscribe"
        pendingButton="Unsubscribing..."
      />
    </div>
  );
}
