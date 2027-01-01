"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { inputClass, primaryButtonClass } from "@/components/form-styles";
import { Markdown } from "@/components/markdown";
import { MarkdownEditor } from "@/components/markdown-editor";
import { cn } from "@/lib/utils";
import { saveArticle } from "./actions";
import { CoverField, NO_COVER, type Cover } from "./cover-field";
import { StatusActions, type MoveButton } from "./status-actions";

type Values = {
  title: string;
  slug: string;
  summary: string;
  contentMd: string;
  sectionId: string;
} & Cover;

const EMPTY: Values = { title: "", slug: "", summary: "", contentMd: "", sectionId: "", ...NO_COVER };
const labelClass = "mb-2 block text-sm font-medium";

export function ArticleForm({
  sections,
  article,
  buttons = [],
  canUpload,
}: {
  sections: { id: string; name: string }[];
  article?: Values & { id: string; version: string; status: "DRAFT" | "REVIEW" | "PUBLISHED"; slugLocked: boolean };
  buttons?: MoveButton[];
  /** False until image storage is set up. */
  canUpload: boolean;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Values>(() =>
    article
      ? {
          title: article.title,
          slug: article.slug,
          summary: article.summary,
          contentMd: article.contentMd,
          sectionId: article.sectionId,
          coverImageId: article.coverImageId,
          coverUrl: article.coverUrl,
          coverAlt: article.coverAlt,
          coverCredit: article.coverCredit,
        }
      : EMPTY,
  );
  const [saved, setSaved] = useState(values);
  const [version, setVersion] = useState(article?.version);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const slugLocked = article?.slugLocked;

  const dirty = (Object.keys(values) as (keyof Values)[]).some((key) => values[key] !== saved[key]);

  // Warn before losing unsaved text, on tab close and on in-app links.
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element && event.target.closest("a[href]");
      if (!link || link.getAttribute("target") === "_blank" || event.ctrlKey || event.metaKey) return;
      if (!window.confirm("You have unsaved changes. Leave without saving?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  const field = (key: keyof Values) => ({
    id: key,
    name: key,
    value: values[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setValues((current) => ({ ...current, [key]: event.target.value })),
  });

  function save(event: React.FormEvent) {
    event.preventDefault();
    const submitted = values;
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await saveArticle({ ...submitted, id: article?.id, version });
        // State set after an await needs its own transition to land together with `pending`.
        startTransition(() => {
          if (!result.ok) {
            setError(result.error);
            return;
          }
          // Keep anything typed while the save was running.
          setValues((current) => (current.slug === submitted.slug ? { ...current, slug: result.slug } : current));
          setSaved({ ...submitted, slug: result.slug });
          setVersion(result.version);
          if (!article) router.replace(`/admin/articles/${result.id}`);
        });
      } catch {
        setError("Could not save. Your text is still here, so please try again.");
      }
    });
  }

  return (
    <form onSubmit={save} className="mt-8 space-y-6">
      <div>
        <label htmlFor="title" className={labelClass}>Title</label>
        <input {...field("title")} required maxLength={200} readOnly={pending && !article} className={cn(inputClass, "text-lg font-medium")} />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="sectionId" className={labelClass}>Section</label>
          <select {...field("sectionId")} required className={inputClass}>
            <option value="" disabled>Choose a section</option>
            {sections.map((section) => (
              <option key={section.id} value={section.id}>{section.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="slug" className={labelClass}>Web address</label>
          <input {...field("slug")} maxLength={100} readOnly={slugLocked} placeholder="Made from the title" className={cn(inputClass, slugLocked && "text-foreground/60")} />
          {slugLocked && <p className="mt-2 text-sm text-foreground/60">Fixed once published, so links keep working.</p>}
        </div>
      </div>

      <div>
        <label htmlFor="summary" className={labelClass}>Summary</label>
        <textarea {...field("summary")} rows={2} maxLength={500} className={inputClass} />
      </div>

      <CoverField cover={values} canUpload={canUpload} onChange={(cover) => setValues((current) => ({ ...current, ...cover }))} />

      <div>
        <div className="mb-2 flex items-center justify-between">
          <label htmlFor="contentMd" className="text-sm font-medium">Article</label>
          <button
            type="button"
            aria-pressed={preview}
            onClick={() => setPreview(!preview)}
            className="rounded-md px-3 py-1 text-sm font-medium outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            {preview ? "Keep writing" : "Preview"}
          </button>
        </div>
        {/* Hidden rather than unmounted, so undo history and scroll position survive a preview. */}
        <div className={cn(preview && "hidden")}>
          <MarkdownEditor {...field("contentMd")} rows={22} canUpload={canUpload} />
        </div>
        {preview && (
          <div className="min-h-96 rounded-lg border border-foreground/20 p-5">
            {values.contentMd.trim() ? (
              <Markdown>{values.contentMd}</Markdown>
            ) : (
              <p className="text-foreground/60">Nothing to preview yet.</p>
            )}
          </div>
        )}
      </div>

      <div className="sticky bottom-0 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-foreground/10 bg-background py-4">
        <button type="submit" disabled={pending} className={primaryButtonClass}>
          {pending ? "Saving..." : !article || article.status === "DRAFT" ? "Save draft" : "Save changes"}
        </button>
        <div aria-live="polite" className="text-sm">
          {error ? (
            <p className="text-red-700 dark:text-red-300">{error}</p>
          ) : (
            <p className="text-foreground/60">{dirty ? "Unsaved changes" : article ? "Saved" : ""}</p>
          )}
        </div>
        {article && version && (
          <div className="sm:ml-auto">
            <StatusActions
              id={article.id}
              version={version}
              buttons={buttons}
              unsaved={dirty || pending}
              onChanged={setVersion}
            />
          </div>
        )}
      </div>
    </form>
  );
}
