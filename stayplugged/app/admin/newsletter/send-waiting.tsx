"use client";

import { useActionState } from "react";

import { primaryButtonClass } from "@/components/form-styles";
import { sendWaiting } from "./actions";

export function SendWaiting({ waiting }: { waiting: number }) {
  const [state, formAction, pending] = useActionState(sendWaiting, {});

  return (
    <div aria-live="polite" className="mt-3">
      {waiting > 0 && (
        <form action={formAction} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-foreground/10 p-4">
          <p className="text-sm">
            <span className="font-medium">
              {waiting.toLocaleString("en-IN")} confirmation {waiting === 1 ? "email is" : "emails are"} waiting
            </span>
            <span className="mt-1 block text-foreground/60">
              They were over the sending limit or failed. Each click sends up to 25, oldest first.
            </span>
          </p>
          <button type="submit" disabled={pending} className={primaryButtonClass}>
            {pending ? "Sending..." : "Send now"}
          </button>
        </form>
      )}
      {state.message && <p className="mt-2 text-sm text-foreground/70">{state.message}</p>}
    </div>
  );
}
