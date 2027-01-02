import "server-only";

import { randomUUID } from "node:crypto";

import { type Prisma, prisma } from "@stayplugged/database";
import { REPORT_LABEL } from "./delivery-reports";
import { emailConfigured } from "./email";
import { emailRoomAt, takeEmailSlot } from "./email-limits";
import { emailHash, getIssueEmail, UNSUBSCRIBE_PLACEHOLDER } from "./issues";
import { sendLogged, unsubscribeLinks } from "./newsletter";
import { MAX_ATTEMPTS, outcomeOf } from "./send-outcome";

// Callers of everything here must check that the user is an admin.

const BATCH = 10;
const BATCH_MS = 20_000; // Well inside the host's request timeout.
const INTERRUPTED_MS = 2 * 60_000; // Much longer than a batch can take.
const RETRY_MS = 60_000;
const OVER_LIMIT_MS = 10 * 60_000; // Only if the provider's limit is lower than email-limits.ts expects.
const FAILURES_IN_A_ROW = 3;

/** True when issues can be sent: email works, and unsubscribe links can be signed. */
export function sendingConfigured() {
  return emailConfigured() && Boolean(process.env.NEWSLETTER_LINK_SECRET);
}

export function countReaders() {
  return prisma.subscriber.count({ where: { status: "SUBSCRIBED" } });
}

/** Fixes the content and the list of readers. Returns what is wrong, or null. Emails are sent by `sendBatch`. */
export async function startIssue(id: string, seenHash: string) {
  // Rendered twice: as the admin saw it, and with the placeholder that is replaced for each reader.
  const [seen, email] = await Promise.all([getIssueEmail(id), getIssueEmail(id, undefined, UNSUBSCRIBE_PLACEHOLDER)]);
  if (!seen || !email) return "Reload the page and try again.";
  if (emailHash(seen.html) !== seenHash || Number(seen.updatedAt) !== Number(email.updatedAt)) {
    return "This issue or one of its stories just changed. Reload the page and check the preview again.";
  }
  if (email.stories === 0) return "Add a story first.";

  return prisma.$transaction(
    async (tx) => {
      const { count } = await tx.newsletterIssue.updateMany({
        where: { id, status: "DRAFT", updatedAt: email.updatedAt },
        data: { status: "SENDING", startedAt: new Date(), sentHtml: email.html, sentText: email.text },
      });
      if (count === 0) return "This issue just changed or is already being sent. Reload the page.";
      const readers = await tx.subscriber.findMany({ where: { status: "SUBSCRIBED" }, select: { id: true } });
      // Undoes the change above.
      if (readers.length === 0) throw new Error("No readers");
      await tx.newsletterDelivery.createMany({ data: readers.map((reader) => ({ issueId: id, subscriberId: reader.id })) });
      return null;
    },
    { timeout: 20_000 },
  ).catch((error) => {
    if (error instanceof Error && error.message === "No readers") return "Nobody is subscribed yet.";
    throw error;
  });
}

export async function getProgress(id: string) {
  const [groups, batches, problems, undelivered] = await Promise.all([
    prisma.newsletterDelivery.groupBy({ by: ["status", "report"], where: { issueId: id }, _count: true }),
    prisma.newsletterBatch.findMany({ where: { issueId: id }, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.newsletterDelivery.findMany({
      where: { issueId: id, OR: [{ status: { in: ["FAILED", "UNSURE"] } }, { status: "QUEUED", attempts: { gt: 0 } }] },
      select: { id: true, status: true, error: true, attempts: true, subscriber: { select: { email: true } } },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
    prisma.newsletterDelivery.findMany({
      where: { issueId: id, report: { not: null, notIn: ["DELIVERED"] } },
      select: { id: true, report: true, reportDetail: true, subscriber: { select: { email: true } } },
      orderBy: { reportedAt: "desc" },
      take: 100,
    }),
  ]);
  type Group = (typeof groups)[number];
  const sum = (matches: (group: Group) => boolean) =>
    groups.filter(matches).reduce((total, group) => total + group._count, 0);
  const count = (status: Group["status"]) => sum((group) => group.status === status);
  const reported = (report: Group["report"]) => sum((group) => group.status === "SENT" && group.report === report);
  return {
    total: sum(() => true),
    sent: count("SENT"),
    waiting: count("QUEUED") + count("SENDING"),
    failed: count("FAILED"),
    unsure: count("UNSURE"),
    skipped: count("SKIPPED"),
    batches,
    problems: problems.map(({ subscriber, ...problem }) => ({ ...problem, email: subscriber.email })),
    reports: {
      delivered: reported("DELIVERED"),
      bounced: reported("BOUNCED"),
      spam: reported("SPAM"),
      failed: reported("FAILED") + reported("SUPPRESSED"),
      none: reported(null),
    },
    undelivered: undelivered.map(({ id, report, reportDetail, subscriber }) => ({
      id,
      email: subscriber.email,
      label: report && REPORT_LABEL[report],
      detail: reportDetail,
    })),
  };
}

export type Progress = Awaited<ReturnType<typeof getProgress>>;

/** `waitMs`: call again after this long. `stopped`: an admin has to look at this first. Neither: call again now. */
export type BatchResult = { done: boolean; waitMs?: number; stopped?: string };

/** Sends the next few emails of an issue. Safe to call from several tabs at once. */
export async function sendBatch(id: string): Promise<BatchResult> {
  if (!sendingConfigured()) return { done: false, stopped: "Email is not set up." };
  const issue = await prisma.newsletterIssue.findUnique({
    where: { id },
    select: { status: true, subject: true, sentHtml: true, sentText: true },
  });
  if (issue?.status === "SENT") return { done: true };
  const { sentHtml, sentText } = issue ?? {};
  if (issue?.status !== "SENDING" || !sentHtml || !sentText) return { done: false, stopped: "This issue is not being sent." };

  const started = Date.now();
  // Left behind by a batch that was cut off. Nobody knows whether these emails went out.
  await prisma.newsletterDelivery.updateMany({
    where: { issueId: id, status: "SENDING", updatedAt: { lt: new Date(started - INTERRUPTED_MS) } },
    data: { status: "UNSURE", error: "Sending was interrupted." },
  });

  const queued = { issueId: id, status: "QUEUED" } satisfies Prisma.NewsletterDeliveryWhereInput;
  const due = { ...queued, OR: [{ retryAt: null }, { retryAt: { lte: new Date() } }] };
  const queue = await prisma.newsletterDelivery.findMany({
    where: due,
    select: { id: true, subscriberId: true, attempts: true },
    orderBy: { id: "asc" },
    take: BATCH,
  });
  if (queue.length === 0) return whenNothingIsDue(id, queued);

  const room = Number(await emailRoomAt("issue", queue.length)) - Date.now();
  if (room > 0) return { done: false, waitMs: room };

  const batch = await prisma.newsletterBatch.create({ data: { issueId: id }, select: { id: true } });
  let attempted = 0;
  let inARow = 0;
  let stopped: string | undefined;
  let waitMs: number | undefined;
  // Saved one by one, so the numbers are right even if this batch is cut off.
  const count = (result: "sent" | "retrying" | "failed" | "unsure") => {
    attempted++;
    return prisma.newsletterBatch.update({ where: { id: batch.id }, data: { [result]: { increment: 1 } } });
  };
  for (const { id: deliveryId, subscriberId, attempts } of queue) {
    if (Date.now() - started > BATCH_MS) break;
    const { link, headers } = unsubscribeLinks(subscriberId);

    // Only one batch can claim a reader, so nobody is emailed twice.
    const messageId = randomUUID();
    const claimed = await prisma.newsletterDelivery.updateMany({
      where: { id: deliveryId, status: "QUEUED" },
      data: { status: "SENDING", attempts: attempts + 1, retryAt: null, messageId, report: null, reportDetail: null, reportedAt: null },
    });
    if (claimed.count === 0) continue;
    const finish = (data: Prisma.NewsletterDeliveryUpdateManyMutationInput) =>
      prisma.newsletterDelivery.updateMany({ where: { id: deliveryId, status: "SENDING" }, data });

    const reader = await prisma.subscriber.findFirst({
      where: { id: subscriberId, status: "SUBSCRIBED" },
      select: { email: true },
    });
    if (!reader) {
      await finish({ status: "SKIPPED", error: null });
      continue;
    }
    // After the claim, so two open tabs do not use up two places for one reader.
    if (await takeEmailSlot("issue")) {
      await finish({ status: "QUEUED", attempts });
      break;
    }

    let failure: unknown;
    try {
      await sendLogged(subscriberId, "ISSUE", {
        messageId,
        to: reader.email,
        subject: issue.subject,
        text: sentText.replaceAll(UNSUBSCRIBE_PLACEHOLDER, link),
        html: sentHtml.replaceAll(UNSUBSCRIBE_PLACEHOLDER, link),
        headers,
      });
    } catch (error) {
      failure = error;
    }
    if (!failure) {
      await finish({ status: "SENT", error: null });
      await count("sent");
      inARow = 0;
      continue;
    }

    const error = (failure instanceof Error ? failure.message : String(failure)).slice(0, 500);
    const outcome = outcomeOf(failure);
    if (outcome === "stop" || outcome === "wait") {
      // Not this reader's fault, so it does not use up one of their attempts.
      await finish({ status: "QUEUED", attempts });
      if (outcome === "stop") stopped = error;
      else waitMs = OVER_LIMIT_MS;
      break;
    }
    if (outcome === "unsure") {
      await finish({ status: "UNSURE", error });
      await count("unsure");
    } else if (outcome === "retry" && attempts + 1 < MAX_ATTEMPTS) {
      await finish({ status: "QUEUED", error, retryAt: new Date(Date.now() + RETRY_MS * (attempts + 1)) });
      await count("retrying");
    } else {
      await finish({ status: "FAILED", error });
      await count("failed");
    }
    if (++inARow >= FAILURES_IN_A_ROW) {
      stopped = `${FAILURES_IN_A_ROW} emails in a row could not be sent. The last reason: ${error}`;
      break;
    }
  }

  if (attempted === 0) await prisma.newsletterBatch.delete({ where: { id: batch.id } });
  return { done: false, stopped, waitMs };
}

async function whenNothingIsDue(id: string, queued: Prisma.NewsletterDeliveryWhereInput): Promise<BatchResult> {
  const [retry, inFlight] = await Promise.all([
    prisma.newsletterDelivery.findFirst({ where: queued, orderBy: { retryAt: "asc" }, select: { retryAt: true } }),
    prisma.newsletterDelivery.count({ where: { issueId: id, status: "SENDING" } }),
  ]);
  if (retry) return { done: false, waitMs: Math.max(1000, Number(retry.retryAt) - Date.now()) };
  // Another tab is sending these, or they were cut off and become UNSURE soon.
  if (inFlight > 0) return { done: false, waitMs: 15_000 };
  await prisma.newsletterIssue.updateMany({
    where: { id, status: "SENDING", deliveries: { none: { status: { in: ["QUEUED", "SENDING"] } } } },
    data: { status: "SENT", sentAt: new Date() },
  });
  return { done: true };
}

/** Puts failed or unsure readers back in the queue. */
export async function requeue(id: string, status: "FAILED" | "UNSURE") {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.newsletterDelivery.updateMany({
      where: { issueId: id, status },
      data: { status: "QUEUED", attempts: 0, retryAt: null, error: null },
    });
    if (count > 0) await tx.newsletterIssue.updateMany({ where: { id, status: "SENT" }, data: { status: "SENDING" } });
    return count;
  });
}
