"use client";

import { useActionState } from "react";

import { inputClass, secondaryButtonClass } from "@/components/form-styles";
import { saveSection } from "./actions";

export function SectionForm({ section }: { section?: { id: string; name: string } }) {
  const [state, formAction, pending] = useActionState(saveSection, {});

  return (
    <form action={formAction}>
      <div className="flex gap-3">
        {section && <input type="hidden" name="id" value={section.id} />}
        <input
          name="name"
          aria-label={section ? `Name of ${section.name}` : "New section name"}
          required
          maxLength={60}
          defaultValue={state.name ?? section?.name}
          placeholder={section ? undefined : "New section"}
          className={inputClass}
        />
        <button type="submit" disabled={pending} className={`${secondaryButtonClass} h-auto shrink-0`}>
          {section ? "Rename" : "Add"}
        </button>
      </div>
      <div role="alert">
        {state.error && <p className="mt-2 text-sm text-red-700 dark:text-red-300">{state.error}</p>}
      </div>
    </form>
  );
}
