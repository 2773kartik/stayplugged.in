"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";

import { inputClass } from "@/components/form-styles";
import { cn } from "@/lib/utils";

export type Story = { id: string; title: string; section: string; published: boolean };
export type ChosenStory = Story & { format: "SUMMARY" | "FULL" };

const iconButton =
  "inline-flex h-9 w-9 items-center justify-center rounded-md outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-orange-500 disabled:opacity-30";

/** Picks the stories in an issue, their order, and how much of each one to include. */
export function StoryList({
  available,
  chosen,
  onChange,
}: {
  available: Story[];
  chosen: ChosenStory[];
  onChange: (stories: ChosenStory[]) => void;
}) {
  const unused = available.filter((story) => !chosen.some(({ id }) => id === story.id));

  function move(index: number, by: number) {
    const next = [...chosen];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  }

  return (
    <div>
      {chosen.length > 0 && (
        <ol className="mb-3 divide-y divide-foreground/10 rounded-lg border border-foreground/20">
          {chosen.map((story, index) => (
            <li key={story.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
              <div className="min-w-0 flex-1 basis-60">
                <p className="font-medium break-words">{story.title}</p>
                <p className="text-sm text-foreground/60">{story.section}</p>
                {!story.published && (
                  <p className="text-sm text-red-700 dark:text-red-300">Not published any more. Remove it to save.</p>
                )}
              </div>
              <select
                aria-label={`How much of “${story.title}” to include`}
                value={story.format}
                onChange={(event) => {
                  const format = event.target.value as ChosenStory["format"];
                  onChange(chosen.map((other) => (other.id === story.id ? { ...other, format } : other)));
                }}
                className={cn(inputClass, "w-auto py-1.5 text-sm")}
              >
                <option value="SUMMARY">Summary + Read more</option>
                <option value="FULL">Full story</option>
              </select>
              <div className="flex">
                <button type="button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move “${story.title}” up`} className={iconButton}>
                  <ArrowUp aria-hidden="true" className="h-4 w-4" />
                </button>
                <button type="button" disabled={index === chosen.length - 1} onClick={() => move(index, 1)} aria-label={`Move “${story.title}” down`} className={iconButton}>
                  <ArrowDown aria-hidden="true" className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => onChange(chosen.filter(({ id }) => id !== story.id))} aria-label={`Remove “${story.title}”`} className={iconButton}>
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {unused.length > 0 ? (
        <select
          id="add-story"
          aria-label="Add a story"
          value=""
          disabled={chosen.length >= 20}
          onChange={(event) => {
            const story = unused.find(({ id }) => id === event.target.value);
            if (story) onChange([...chosen, { ...story, format: "SUMMARY" }]);
          }}
          className={inputClass}
        >
          <option value="" disabled>Add a story...</option>
          {unused.map((story) => (
            <option key={story.id} value={story.id}>{story.title} ({story.section})</option>
          ))}
        </select>
      ) : (
        <p className="text-sm text-foreground/60">
          {available.length > 0 ? "Every published story is in this issue." : "No stories are published yet."}
        </p>
      )}
    </div>
  );
}
