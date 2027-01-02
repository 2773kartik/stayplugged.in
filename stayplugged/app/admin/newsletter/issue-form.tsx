"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { inputClass, primaryButtonClass, secondaryButtonClass } from "@/components/form-styles";
import { MarkdownEditor } from "@/components/markdown-editor";
import { useUnsavedWarning } from "@/components/use-unsaved-warning";
import { cn } from "@/lib/utils";
import { deleteIssue, saveIssue, sendTest } from "./issue-actions";
import { startSending } from "./send-actions";
import { AUTO_START, sendingTime } from "./sending";
import { StoryList, type ChosenStory, type Story } from "./story-list";

type Values = { subject: string; previewText: string; introMd: string; stories: ChosenStory[] };

const EMPTY: Values = { subject: "", previewText: "", introMd: "", stories: [] };
const labelClass = "mb-2 block text-sm font-medium";

export function IssueForm({
  available,
  issue,
  canUpload,
  canTest = false,
  send,
}: {
  available: Story[];
  issue?: Values & { id: string; version: string };
  /** False until image storage is set up. */
  canUpload: boolean;
  /** False until email is set up. */
  canTest?: boolean;
  /** Missing until email is set up. `hash` identifies the saved email in the preview. */
  send?: { hash: string; readers: number };
}) {
  const router = useRouter();
  const [values, setValues] = useState<Values>(() =>
    issue
      ? { subject: issue.subject, previewText: issue.previewText, introMd: issue.introMd, stories: issue.stories }
      : EMPTY,
  );
  const [saved, setSaved] = useState(values);
  const [version, setVersion] = useState(issue?.version);
  const [result, setResult] = useState<{ error?: string; message?: string }>({});
  const [pending, startTransition] = useTransition();

  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  useUnsavedWarning(dirty);

  const field = (key: "subject" | "previewText" | "introMd") => ({
    id: key,
    name: key,
    value: values[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValues((current) => ({ ...current, [key]: event.target.value })),
  });

  function run(action: () => Promise<void>, problem: string) {
    setResult({});
    startTransition(async () => {
      try {
        await action();
      } catch {
        setResult({ error: problem });
      }
    });
  }

  function save(event: React.FormEvent) {
    event.preventDefault();
    const submitted = values;
    run(async () => {
      const stories = submitted.stories.map(({ id, format }) => ({ id, format }));
      const response = await saveIssue({ ...submitted, stories, id: issue?.id, version });
      // State set after an await needs its own transition to land together with `pending`.
      startTransition(() => {
        if (!response.ok) {
          setResult({ error: response.error });
          return;
        }
        setSaved(submitted);
        setVersion(response.version);
        if (!issue) router.replace(`/admin/newsletter/${response.id}`);
      });
    }, "Could not save. Your text is still here, so please try again.");
  }

  function test(id: string) {
    run(async () => {
      const response = await sendTest(id);
      setResult(response.ok ? { message: response.message } : { error: response.error });
    }, "Could not send the test. Please try again.");
  }

  function start(id: string, { hash, readers }: { hash: string; readers: number }) {
    const people = `${readers.toLocaleString("en-IN")} ${readers === 1 ? "reader" : "readers"}`;
    if (
      !window.confirm(
        `Send “${saved.subject}” to ${people}? This cannot be undone, and the issue cannot be changed afterwards.\n\nIt takes ${sendingTime(readers)}. Keep the page open until it is done.`,
      )
    ) {
      return;
    }
    run(async () => {
      // The page changes to the sending view, which starts by itself only this once.
      sessionStorage.setItem(AUTO_START, id);
      const { error } = await startSending(id, hash);
      if (error) {
        sessionStorage.removeItem(AUTO_START);
        setResult({ error });
      }
    }, "Could not start sending. Reload the page to check before trying again.");
  }

  return (
    <>
      <form onSubmit={save} className="mt-8 space-y-6">
        <div>
          <label htmlFor="subject" className={labelClass}>Subject</label>
          <input {...field("subject")} required maxLength={150} readOnly={pending && !issue} className={cn(inputClass, "text-lg font-medium")} />
        </div>
        <div>
          <label htmlFor="previewText" className={labelClass}>Inbox preview</label>
          <input {...field("previewText")} maxLength={200} aria-describedby="preview-help" className={inputClass} />
          <p id="preview-help" className="mt-2 text-sm text-foreground/60">The line most inboxes show after the subject.</p>
        </div>
        <div>
          <label htmlFor="introMd" className={labelClass}>Introduction</label>
          <MarkdownEditor {...field("introMd")} rows={8} maxLength={20_000} canUpload={canUpload} />
        </div>
        <fieldset>
          <legend className={labelClass}>Stories</legend>
          <StoryList
            available={available}
            chosen={values.stories}
            onChange={(stories) => setValues((current) => ({ ...current, stories }))}
          />
        </fieldset>

        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={pending} className={primaryButtonClass}>{issue ? "Save" : "Create draft"}</button>
          {issue && canTest && (
            <button type="button" disabled={pending || dirty} onClick={() => test(issue.id)} className={secondaryButtonClass}>
              Send me a test
            </button>
          )}
          {issue && send && (
            <button
              type="button"
              disabled={pending || dirty || send.readers === 0 || values.stories.length === 0}
              onClick={() => start(issue.id, send)}
              className={secondaryButtonClass}
            >
              Send to {send.readers.toLocaleString("en-IN")} {send.readers === 1 ? "reader" : "readers"}...
            </button>
          )}
          <p aria-live="polite" className={cn("text-sm", result.error ? "text-red-700 dark:text-red-300" : "text-foreground/60")}>
            {pending
              ? "Working..."
              : (result.error ?? (dirty ? "Unsaved changes" : (result.message ?? (issue ? "Saved" : ""))))}
          </p>
        </div>
      </form>

      {issue && (
        <form
          action={deleteIssue}
          onSubmit={(event) => {
            if (!window.confirm(`Delete the draft “${saved.subject}”? This cannot be undone.`)) event.preventDefault();
          }}
          className="mt-4"
        >
          <input type="hidden" name="id" value={issue.id} />
          <button type="submit" disabled={pending} className="text-sm text-red-700 underline-offset-4 hover:underline dark:text-red-300">
            Delete draft
          </button>
        </form>
      )}
    </>
  );
}
