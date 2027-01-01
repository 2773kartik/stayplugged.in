"use client";

import { useState, useTransition } from "react";

import { primaryButtonClass, secondaryButtonClass } from "@/components/form-styles";
import type { Move } from "@/lib/articles";
import { changeStatus } from "./actions";

export type MoveButton = { move: Move; label: string; confirm?: string };

/** Buttons that change an article's status. `version` ties the change to the text on screen. */
export function StatusActions({
  id,
  version,
  buttons,
  unsaved = false,
  onChanged,
}: {
  id: string;
  version: string;
  buttons: MoveButton[];
  unsaved?: boolean;
  onChanged?: (version: string) => void;
}) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  if (buttons.length === 0) return null;

  function run({ move, confirm }: MoveButton) {
    if (confirm && !window.confirm(confirm)) return;
    setError(undefined);
    startTransition(async () => {
      let problem: string | undefined;
      let next: string | undefined;
      try {
        const result = await changeStatus({ id, version, move });
        if (result.ok) next = result.version;
        else problem = result.error;
      } catch {
        problem = "Could not change the status. Please try again.";
      }
      startTransition(() => {
        setError(problem);
        if (next) onChanged?.(next);
      });
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {buttons.map((button) => (
        <button
          key={button.move}
          type="button"
          disabled={pending || unsaved}
          onClick={() => run(button)}
          className={button.move === "return" || button.move === "takeDown" ? secondaryButtonClass : primaryButtonClass}
        >
          {button.label}
        </button>
      ))}
      <p aria-live="polite" className="text-sm">
        {error ? (
          <span className="text-red-700 dark:text-red-300">{error}</span>
        ) : (
          unsaved && <span className="text-foreground/60">Save your changes first.</span>
        )}
      </p>
    </div>
  );
}
