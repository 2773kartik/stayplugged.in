"use client";

import { useActionState } from "react";

import { primaryButtonClass } from "@/components/form-styles";

export type TokenFormState = { done?: boolean; error?: string };

type Text = { title: string; body: string };

/** One button that acts on the signed token from an emailed link. */
export function TokenForm({
  action,
  token,
  before,
  after,
  button,
  pendingButton,
}: {
  action: (previous: TokenFormState, formData: FormData) => Promise<TokenFormState>;
  token: string;
  before: Text;
  after: Text;
  button: string;
  pendingButton: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const text = state.done ? after : before;

  return (
    <div aria-live="polite">
      <h1 className="text-3xl font-semibold tracking-tight">{text.title}</h1>
      <p className="mt-4 text-foreground/70">{text.body}</p>
      {!state.done && (
        <form action={formAction}>
          <input type="hidden" name="token" value={token} />
          {state.error && <p className="mt-4 text-sm text-red-700 dark:text-red-300">{state.error}</p>}
          <button type="submit" disabled={pending} className={`${primaryButtonClass} mt-6`}>
            {pending ? pendingButton : button}
          </button>
        </form>
      )}
    </div>
  );
}
