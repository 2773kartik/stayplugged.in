"use client";

import { useActionState } from "react";

import { primaryButtonClass } from "@/components/form-styles";
import { confirm } from "../actions";

export function ConfirmForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(confirm, {});

  return (
    <div aria-live="polite">
      <h1 className="text-3xl font-semibold tracking-tight">
        {state.done ? "You’re subscribed" : "Confirm your subscription"}
      </h1>
      {state.done ? (
        <p className="mt-4 text-foreground/70">Thanks for joining. The next issue will land in your inbox.</p>
      ) : (
        <form action={formAction} className="mt-4">
          <p className="text-foreground/70">Press the button to start getting the StayPlugged newsletter.</p>
          <input type="hidden" name="token" value={token} />
          {state.error && <p className="mt-4 text-sm text-red-700 dark:text-red-300">{state.error}</p>}
          <button type="submit" disabled={pending} className={`${primaryButtonClass} mt-6`}>
            {pending ? "Confirming..." : "Confirm"}
          </button>
        </form>
      )}
    </div>
  );
}
