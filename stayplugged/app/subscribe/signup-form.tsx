"use client";

import { useCallback, useRef, useState, useTransition } from "react";

import { inputClass, primaryButtonClass } from "@/components/form-styles";
import { subscribe } from "./actions";

type Turnstile = {
  render(element: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let script: Promise<Turnstile> | undefined;

/** Loaded on first use, so readers who never touch the form make no request to Cloudflare. */
function loadTurnstile() {
  script ??= new Promise<Turnstile>((resolve, reject) => {
    const element = document.createElement("script");
    element.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    element.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile did not load")));
    element.onerror = () => {
      script = undefined;
      element.remove();
      reject(new Error("Turnstile did not load"));
    };
    document.head.append(element);
  });
  return script;
}

export function SignupForm({ siteKey }: { siteKey: string }) {
  const box = useRef<HTMLDivElement | null>(null);
  const widget = useRef<string>(undefined);
  const starting = useRef<Promise<void>>(undefined);
  const token = useRef("");
  const waiting = useRef<(token: string) => void>(undefined);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState<"now" | "later">();
  const [pending, startTransition] = useTransition();

  // Cloudflare keeps checking on its widget until told that it is gone.
  const attachBox = useCallback((element: HTMLDivElement) => {
    box.current = element;
    return () => {
      if (widget.current) window.turnstile?.remove(widget.current);
      box.current = null;
      widget.current = starting.current = undefined;
    };
  }, []);

  function start() {
    starting.current ??= loadTurnstile()
      .then((turnstile) => {
        if (!box.current) return;
        widget.current = turnstile.render(box.current, {
          sitekey: siteKey,
          appearance: "interaction-only",
          size: "flexible",
          callback: (value: string) => {
            token.current = value;
            waiting.current?.(value);
          },
          "expired-callback": () => {
            token.current = "";
            if (widget.current) window.turnstile?.reset(widget.current);
          },
        });
      })
      .catch((reason) => {
        starting.current = undefined;
        throw reason;
      });
    return starting.current;
  }

  /** Waits for the check, which may still be running or need a click from the visitor. */
  async function getToken() {
    await start();
    if (token.current) return token.current;
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Turnstile timed out")), 30_000);
      waiting.current = (value) => {
        clearTimeout(timer);
        resolve(value);
      };
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const website = String(new FormData(event.currentTarget).get("website") ?? "");
    setError(undefined);
    startTransition(async () => {
      let problem: string | undefined;
      let delayed = false;
      try {
        const result = await subscribe({ email, website, token: await getToken() });
        if (result.ok) delayed = Boolean(result.delayed);
        else problem = result.error;
      } catch {
        problem = "Could not sign you up. Check your connection or ad blocker, then try again.";
      }
      // Each token works once.
      token.current = "";
      if (widget.current && problem) window.turnstile?.reset(widget.current);
      startTransition(() => {
        setError(problem);
        setSent(problem ? undefined : delayed ? "later" : "now");
      });
    });
  }

  return (
    <div aria-live="polite" className="mt-8 max-w-xl">
      {sent ? (
        <p className="rounded-lg border border-foreground/15 px-4 py-3">
          <span className="font-medium">{sent === "now" ? "Check your inbox." : "Your signup is saved."}</span>{" "}
          <span className="text-foreground/70">
            {sent === "now"
              ? "If you are not subscribed yet, we have sent a link to confirm. Look in spam if it does not arrive."
              : "Lots of people are joining right now. If you are not subscribed yet, we will email you a link to confirm, but it may take a while."}
          </span>
        </p>
      ) : (
        <form onSubmit={submit} onFocus={() => void start().catch(() => {})}>
          <label htmlFor="newsletter-email" className="mb-2 block text-sm font-medium">
            Get the newsletter
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="newsletter-email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClass}
            />
            <button type="submit" disabled={pending} className={`${primaryButtonClass} h-auto min-h-11 shrink-0`}>
              {pending ? "Signing up..." : "Sign up"}
            </button>
          </div>
          <div aria-hidden="true" className="absolute -left-[9999px]">
            <label>
              Leave this empty
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <div ref={attachBox} className="mt-3 empty:mt-0" />
          {error && <p className="mt-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
        </form>
      )}
    </div>
  );
}
