"use client";

import { Bold, Heading2, Heading3, ImagePlus, Italic, Link, List, ListOrdered, Quote } from "lucide-react";
import { useRef } from "react";

import { format, insertImage, type Edit, type Format } from "@/lib/markdown-edit";
import { cn } from "@/lib/utils";
import { inputClass } from "./form-styles";
import { ImagePicker } from "./image-picker";

const BUTTONS: { kind: Format; label: string; icon: typeof Bold; key?: string }[] = [
  { kind: "bold", label: "Bold", icon: Bold, key: "b" },
  { kind: "italic", label: "Italic", icon: Italic, key: "i" },
  { kind: "heading", label: "Heading", icon: Heading2 },
  { kind: "subheading", label: "Subheading", icon: Heading3 },
  { kind: "list", label: "Bulleted list", icon: List },
  { kind: "numbered", label: "Numbered list", icon: ListOrdered },
  { kind: "quote", label: "Quote", icon: Quote },
  { kind: "link", label: "Link", icon: Link, key: "k" },
];

const buttonClass =
  "inline-flex h-9 w-9 items-center justify-center rounded-md outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-orange-500";

/** A Markdown text box with formatting buttons. Takes the same props as a `textarea`. */
export function MarkdownEditor({ className, canUpload, ...props }: React.ComponentProps<"textarea"> & { canUpload: boolean }) {
  const box = useRef<HTMLTextAreaElement>(null);

  function change(make: (area: HTMLTextAreaElement) => Edit | null) {
    const area = box.current;
    if (!area) return;
    area.focus();
    const edit = make(area);
    if (!edit) return;
    if (edit.from !== edit.to || edit.text) {
      area.setSelectionRange(edit.from, edit.to);
      // Deprecated, but the only way to change the text that keeps Ctrl+Z working. It also tells React.
      if (edit.text) document.execCommand("insertText", false, edit.text);
      else document.execCommand("delete");
    }
    area.setSelectionRange(edit.start, edit.end);
  }

  const apply = (kind: Format) =>
    change((area) => format(area.value, area.selectionStart, area.selectionEnd, kind));

  function onKeyDown(event: React.KeyboardEvent) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    const button = BUTTONS.find(({ key }) => key === event.key.toLowerCase());
    if (!button) return;
    event.preventDefault();
    apply(button.kind);
  }

  return (
    <div>
      <div role="group" aria-label="Formatting" className="mb-2 flex flex-wrap gap-1">
        {BUTTONS.map(({ kind, label, icon: Icon, key }) => (
          <button
            key={kind}
            type="button"
            aria-label={label}
            title={key ? `${label} (Ctrl+${key.toUpperCase()})` : label}
            // Keeps the text selected, and the keyboard open on phones.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => apply(kind)}
            className={buttonClass}
          >
            <Icon aria-hidden="true" className="h-4 w-4" />
          </button>
        ))}
        {canUpload && (
          <ImagePicker
            aria-label="Insert image"
            title="Insert image"
            className={buttonClass}
            onPicked={(image) => change((area) => insertImage(area.value, area.selectionEnd, image))}
          >
            <ImagePlus aria-hidden="true" className="h-4 w-4" />
          </ImagePicker>
        )}
      </div>
      <textarea
        {...props}
        ref={box}
        onKeyDown={onKeyDown}
        className={cn(inputClass, "font-mono text-sm leading-6", className)}
      />
    </div>
  );
}
