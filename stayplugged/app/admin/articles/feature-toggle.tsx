"use client";

import { useState, useTransition } from "react";

import { secondaryButtonClass } from "@/components/form-styles";
import { setFeatured } from "./actions";

export function FeatureToggle({ id, featured }: { id: string; featured: boolean }) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function run() {
    setError(undefined);
    startTransition(async () => {
      let problem: string | undefined;
      try {
        problem = (await setFeatured({ id, featured: !featured })).error;
      } catch {
        problem = "Could not change the home page. Please try again.";
      }
      startTransition(() => setError(problem));
    });
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button type="button" disabled={pending} onClick={run} className={secondaryButtonClass}>
        {featured ? "Remove from home page" : "Feature on home page"}
      </button>
      <p aria-live="polite" className="text-sm">
        {error ? (
          <span className="text-red-700 dark:text-red-300">{error}</span>
        ) : (
          featured && <span className="text-foreground/60">Featured on the home page</span>
        )}
      </p>
    </div>
  );
}
