"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { primaryButtonClass, secondaryButtonClass } from "@/components/form-styles";
import { useUnsavedWarning } from "@/components/use-unsaved-warning";
import { formatDateTime } from "@/lib/dates";
import type { Progress } from "@/lib/issue-sending";
import { retry, sendNext } from "./send-actions";
import { AUTO_START, sendingTime } from "./sending";

const LOST_CONNECTION_TRIES = 5;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const number = (value: number) => value.toLocaleString("en-IN");

function countdown(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes > 0 ? `${minutes} min ${String(seconds % 60).padStart(2, "0")} s` : `${seconds} s`;
}

/** Sends an issue batch by batch for as long as this is on screen. */
export function SendProgress({ id, done: initiallyDone, initial }: { id: string; done: boolean; initial: Progress }) {
  const [progress, setProgress] = useState(initial);
  const [done, setDone] = useState(initiallyDone);
  const [running, setRunning] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [waitMs, setWaitMs] = useState(0);
  const [problem, setProblem] = useState<string>();
  // The run that may continue. Pausing or leaving the page clears it.
  const current = useRef<symbol | null>(null);

  const run = useCallback(async () => {
    const mine = Symbol();
    current.current = mine;
    const active = () => current.current === mine;
    setRunning(true);
    setProblem(undefined);

    /** Counts down by the clock, so it is right after the computer was asleep. */
    const wait = async (ms: number) => {
      const until = Date.now() + ms;
      while (active() && Date.now() < until) {
        setWaitMs(until - Date.now());
        await sleep(Math.min(1000, until - Date.now()));
      }
      setWaitMs(0);
    };

    let lost = 0;
    while (active()) {
      try {
        const result = await sendNext(id);
        lost = 0;
        if (result.progress) setProgress(result.progress);
        if (result.done) setDone(true);
        if (result.stopped) setProblem(result.stopped);
        if (result.done || result.stopped) break;
        if (result.waitMs) await wait(result.waitMs);
      } catch {
        // Trying again is safe: every reader is claimed on the server before they are emailed.
        if (++lost >= LOST_CONNECTION_TRIES) {
          setProblem("The connection was lost. Check your internet, then press Continue.");
          break;
        }
        await wait(5000);
      }
    }
    // Unless the page was left, or Continue already started another run.
    if (active() || current.current === null) {
      current.current = null;
      setRunning(false);
      setPausing(false);
    }
  }, [id]);

  useEffect(() => {
    // In a timer, because React mounts twice in development and the first one is thrown away.
    const timer = setTimeout(() => {
      if (sessionStorage.getItem(AUTO_START) !== id) return;
      sessionStorage.removeItem(AUTO_START);
      void run();
    });
    return () => clearTimeout(timer);
  }, [id, run]);
  useEffect(() => () => void (current.current = null), []);

  useUnsavedWarning(running, "Sending pauses if you leave this page. Leave anyway?");

  function pause() {
    setPausing(true);
    current.current = null;
  }

  async function sendAgain(status: "FAILED" | "UNSURE") {
    if (status === "UNSURE" && !window.confirm("Some of these readers may already have this issue, and would get it twice. Send it again?")) return;
    setProblem(undefined);
    try {
      const result = await retry(id, status);
      if (result.error) return setProblem(result.error);
      if (result.progress) setProgress(result.progress);
      setDone(false);
      void run();
    } catch {
      setProblem("Could not retry. Please try again.");
    }
  }

  const { total, sent, waiting, failed, unsure, skipped, batches, problems, reports, undelivered } = progress;
  const handled = total - waiting;
  const status = done
    ? "Finished."
    : pausing
      ? "Pausing after the current batch..."
      : !running
        ? `Paused. ${number(waiting)} still to send.`
        : waitMs > 0
          ? `Next batch in ${countdown(waitMs)}. Keep this page open.`
          : "Sending a batch. Keep this page open.";

  return (
    <section className="mt-6">
      <progress aria-label="Readers done" max={Math.max(total, 1)} value={handled} className="block h-3 w-full accent-orange-600" />
      <p className="mt-2 text-lg font-medium tabular-nums">{number(sent)} of {number(total)} sent</p>
      <p className="text-sm text-foreground/70">
        {[
          waiting > 0 && `${number(waiting)} waiting, ${sendingTime(waiting)}`,
          failed > 0 && `${number(failed)} failed`,
          unsure > 0 && `${number(unsure)} unsure`,
          skipped > 0 && `${number(skipped)} left the list before their turn`,
        ].filter(Boolean).join(" · ")}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        {!done &&
          (running ? (
            <button type="button" onClick={pause} disabled={pausing} className={secondaryButtonClass}>Pause</button>
          ) : (
            <button type="button" onClick={() => void run()} className={primaryButtonClass}>Continue</button>
          ))}
        {!running && failed > 0 && (
          <button type="button" onClick={() => void sendAgain("FAILED")} className={secondaryButtonClass}>Retry failed</button>
        )}
        {!running && unsure > 0 && (
          <button type="button" onClick={() => void sendAgain("UNSURE")} className={secondaryButtonClass}>Retry unsure...</button>
        )}
        <p className="text-sm text-foreground/70 tabular-nums">{status}</p>
      </div>
      <p role="alert" className="mt-3 text-sm break-words text-red-700 dark:text-red-300">{problem}</p>

      {problems.length > 0 && (
        <div className="mt-8">
          <h2 className="font-medium">Problems</h2>
          <p className="mt-1 text-sm text-foreground/60">
            Unsure means the connection broke while sending, so the reader may already have the email. These are not
            retried by themselves. If a delivery report arrives for one, it moves to sent.
          </p>
          <ul className="mt-3 divide-y divide-foreground/10 border-y border-foreground/10">
            {problems.map((item) => (
              <li key={item.id} className="py-3 text-sm">
                <p>
                  <span className="font-medium break-all">{item.email}</span>{" "}
                  <span className="text-foreground/60">
                    {item.status === "FAILED" ? "Failed" : item.status === "UNSURE" ? "Unsure" : `Tries again soon (${item.attempts} of 3 done)`}
                  </span>
                </p>
                {item.error && <p className="mt-1 break-words text-foreground/70">{item.error}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {sent > 0 && (
        <div className="mt-8">
          <h2 className="font-medium">Delivery</h2>
          <p className="mt-1 text-sm text-foreground/60">
            Reports usually arrive within minutes of sending. Reload the page to see new ones. Readers who bounced are
            taken off the list; the others stay on it.
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {([
              ["Delivered", reports.delivered],
              ["Bounced", reports.bounced],
              ["Blocked as spam", reports.spam],
              ["Not delivered", reports.failed],
              ["No report yet", reports.none],
            ] as const).map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse justify-end rounded-xl border border-foreground/10 p-4">
                <dt className="mt-1 text-sm text-foreground/60">{label}</dt>
                <dd className="text-2xl font-semibold tabular-nums">{number(value)}</dd>
              </div>
            ))}
          </dl>
          {undelivered.length > 0 && (
            <ul aria-label="Not delivered" className="mt-3 divide-y divide-foreground/10 border-y border-foreground/10">
              {undelivered.map((item) => (
                <li key={item.id} className="py-3 text-sm">
                  <p>
                    <span className="font-medium break-all">{item.email}</span>{" "}
                    <span className="text-foreground/60">{item.label}</span>
                  </p>
                  {item.detail && <p className="mt-1 break-words text-foreground/70">{item.detail}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {batches.length > 0 && (
        <div className="mt-8">
          <h2 className="font-medium">Batches</h2>
          <div className="mt-3 max-h-80 overflow-auto border-y border-foreground/10">
            <table className="w-full text-left text-sm tabular-nums">
              <thead className="text-foreground/60">
                <tr>
                  <th className="py-2 pr-3 font-normal">Time</th>
                  <th className="py-2 pr-3 font-normal">Sent</th>
                  <th className="py-2 pr-3 font-normal">Will retry</th>
                  <th className="py-2 pr-3 font-normal">Failed</th>
                  <th className="py-2 font-normal">Unsure</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-foreground/10">
                {batches.map((batch) => (
                  <tr key={batch.id}>
                    <td className="py-2 pr-3">{formatDateTime(batch.createdAt)}</td>
                    <td className="py-2 pr-3">{batch.sent}</td>
                    <td className="py-2 pr-3">{batch.retrying}</td>
                    <td className="py-2 pr-3">{batch.failed}</td>
                    <td className="py-2">{batch.unsure}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
