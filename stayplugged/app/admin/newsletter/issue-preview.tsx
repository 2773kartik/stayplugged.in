"use client";

import { useState } from "react";

import { GMAIL_LIMIT, SIZE_WARNING } from "@/lib/issue-size";
import { cn } from "@/lib/utils";

const kb = (bytes: number) => Math.max(1, Math.round(bytes / 1024));

function SizeMeter({ size }: { size: number }) {
  const advice =
    size >= GMAIL_LIMIT
      ? "Gmail will cut this off and show a “View entire message” link. Use summaries for some stories."
      : size >= SIZE_WARNING
        ? "Close to the length where Gmail cuts emails off."
        : "Images do not count.";

  return (
    <>
      <meter
        aria-label="Email size"
        min={0}
        max={GMAIL_LIMIT}
        high={SIZE_WARNING}
        optimum={0}
        value={size}
        className="mt-3 block h-3 w-full"
      />
      <p className={cn("mt-1 text-sm text-foreground/60", size >= SIZE_WARNING && "font-medium text-amber-800 dark:text-amber-300")}>
        {kb(size)} KB of Gmail’s {kb(GMAIL_LIMIT)} KB. {advice}
      </p>
    </>
  );
}

/** An issue exactly as it is emailed. With `size`, also how close it is to the length where Gmail cuts it. */
export function IssuePreview({ html, size }: { html: string; size?: number }) {
  const [phone, setPhone] = useState(false);

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-medium">{size === undefined ? "What readers get" : "Preview of the saved issue"}</h2>
        <div role="group" aria-label="Preview width" className="flex gap-1">
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={phone === value}
              onClick={() => setPhone(value)}
              className={cn(
                "rounded-md px-3 py-1 text-sm font-medium outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-orange-500",
                phone === value && "bg-foreground/10",
              )}
            >
              {value ? "Phone" : "Desktop"}
            </button>
          ))}
        </div>
      </div>

      {size !== undefined && <SizeMeter size={size} />}

      {/* No scripts can run in here. Links open in a new tab. */}
      <iframe
        title="Email preview"
        sandbox="allow-popups allow-popups-to-escape-sandbox"
        srcDoc={html.replace("<head>", '<head><base target="_blank">')}
        className={cn("mx-auto mt-4 block h-[700px] w-full rounded-lg border border-foreground/20 bg-white", phone && "max-w-[375px]")}
      />
    </section>
  );
}
