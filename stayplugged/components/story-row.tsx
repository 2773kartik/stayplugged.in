"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const buttonClass =
  "inline-flex h-9 w-9 items-center justify-center rounded-full border border-foreground/20 outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-orange-500 aria-disabled:cursor-default aria-disabled:opacity-35 aria-disabled:hover:bg-transparent";

/** Cards in a row that scrolls sideways, or stacked on phones. `children` are the `<li>` cards. */
export function StoryRow({ title, children }: { title: string; children: React.ReactNode }) {
  const row = useRef<HTMLUListElement>(null);
  const [canGo, setCanGo] = useState({ back: false, forward: false });

  useEffect(() => {
    const list = row.current;
    if (!list) return;
    const update = () => {
      const left = list.scrollWidth - list.clientWidth - list.scrollLeft;
      setCanGo({ back: list.scrollLeft > 1, forward: left > 1 });
    };
    const observer = new ResizeObserver(update); // Also runs once at the start.
    observer.observe(list);
    list.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      list.removeEventListener("scroll", update);
    };
  }, [children]);

  const move = (direction: 1 | -1) => {
    const list = row.current;
    if (list) list.scrollBy({ left: direction * list.clientWidth * 0.8 });
  };

  return (
    <>
      <div className="flex h-9 items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        {(canGo.back || canGo.forward) && (
          <div className="hidden gap-2 sm:flex">
            {/* aria-disabled rather than disabled, so keyboard focus is not lost at either end. */}
            <button type="button" aria-label="Previous stories" aria-disabled={!canGo.back} onClick={() => move(-1)} className={buttonClass}>
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>
            <button type="button" aria-label="More stories" aria-disabled={!canGo.forward} onClick={() => move(1)} className={buttonClass}>
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
      {/* The padding leaves room for the focus ring, which scrolling would cut off. */}
      <ul
        ref={row}
        className="-mx-1 mt-3 flex flex-col gap-5 p-1 motion-safe:scroll-smooth sm:snap-x sm:scroll-px-1 sm:flex-row sm:overflow-x-auto sm:pb-4 sm:*:w-72 sm:*:shrink-0 sm:*:snap-start"
      >
        {children}
      </ul>
    </>
  );
}
