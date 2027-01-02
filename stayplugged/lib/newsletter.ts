import "server-only";

import { type EmailKind, type Prisma, prisma } from "@stayplugged/database";
import { type Email, emailConfigured, sendEmail } from "./email";
import { takeAttempt } from "./rate-limit";
import { createToken, readToken } from "./signed-token";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const CONFIRM_DAYS = 7;
const LOG_DAYS = 90;
const PURPOSE = "newsletter-confirm";
const UNSUBSCRIBE = "newsletter-unsubscribe";

export function siteUrl() {
  return process.env.SITE_URL ?? "https://stayplugged.in";
}

/** The Turnstile site key when signup is fully set up, otherwise null and the form is hidden. */
export function signupSiteKey() {
  const ready = process.env.TURNSTILE_SECRET_KEY && process.env.NEWSLETTER_LINK_SECRET && emailConfigured();
  return (ready && process.env.TURNSTILE_SITE_KEY) || null;
}

/** Lowercased email, or null if it cannot be one. Whether it exists is settled by the confirmation email. */
export function parseEmail(value: unknown) {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@<>()",;:\\]+@[^\s@<>()",;:\\]+\.[a-z0-9-]{2,}$/.test(email) ? email : null;
}

/** Sends an email and records the result for the admin page. Throws if the provider refuses it. */
export async function sendLogged(subscriberId: string | null, kind: EmailKind, email: Email) {
  let failure: unknown;
  try {
    await sendEmail(email);
  } catch (error) {
    failure = error;
  }
  try {
    const error = failure ? String(failure instanceof Error ? failure.message : failure).slice(0, 500) : null;
    await prisma.emailLog.create({ data: { subscriberId, kind, error } });
    await prisma.emailLog.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - LOG_DAYS * DAY) } } });
  } catch (error) {
    // The email has already gone or failed; losing its record must not change that.
    console.error("Could not record an email", error);
  }
  if (failure) throw failure;
}

/**
 * Takes one place in the limits shared by all confirmation emails, or says how long to wait. They stay under the email
 * provider's 30 a minute and 100 an hour.
 */
export async function takeSendSlot(): Promise<{ wait: string | null }> {
  if (!(await takeAttempt([{ key: "signup-minute", max: 25, windowMs: MINUTE }]))) return { wait: "a minute" };
  if (!(await takeAttempt([{ key: "signup-total", max: 60, windowMs: 60 * MINUTE }]))) return { wait: "an hour" };
  return { wait: null };
}

const waiting = { confirmationDueAt: { not: null }, status: { in: ["PENDING", "UNSUBSCRIBED"] } } satisfies Prisma.SubscriberWhereInput;

export function countWaiting() {
  return prisma.subscriber.count({ where: waiting });
}

/** Saves a pending subscriber who needs a confirmation email. Returns null for active or bounced addresses. */
export async function saveSignup(email: string) {
  // Forget people who never confirmed, unless a link sent to them still works.
  const cutoff = new Date(Date.now() - CONFIRM_DAYS * DAY);
  await prisma.subscriber.deleteMany({
    where: { status: "PENDING", createdAt: { lt: cutoff }, emails: { none: { createdAt: { gte: cutoff } } } },
  });

  const { id, status } = await prisma.subscriber.upsert({
    where: { email },
    create: { email, status: "PENDING", source: "WEBSITE" },
    update: {},
    select: { id: true, status: true },
  });
  if (status !== "PENDING" && status !== "UNSUBSCRIBED") return null;
  await prisma.subscriber.update({ where: { id }, data: { confirmationDueAt: new Date() } });
  return id;
}

/** Emails a confirmation link to someone who is waiting for one. If it fails, they go to the back of the queue. */
export async function sendConfirmation(id: string) {
  const subscriber = await prisma.subscriber.findFirst({ where: { ...waiting, id }, select: { email: true } });
  // Only one caller gets to clear the date, so nobody is emailed twice.
  const claimed = await prisma.subscriber.updateMany({ where: { ...waiting, id }, data: { confirmationDueAt: null } });
  if (!subscriber || claimed.count === 0) return;

  const token = createToken(PURPOSE, id, new Date(Date.now() + CONFIRM_DAYS * DAY));
  const link = `${siteUrl()}/subscribe/confirm?token=${encodeURIComponent(token)}`;
  const ignore = "If you did not ask for this, ignore this email and you will not hear from us again.";
  try {
    await sendLogged(id, "CONFIRMATION", {
      to: subscriber.email,
      subject: "Confirm your StayPlugged subscription",
      text: `Confirm that you want the StayPlugged newsletter:\n\n${link}\n\nThe link works for ${CONFIRM_DAYS} days. ${ignore}`,
      html: `<p>Confirm that you want the StayPlugged newsletter:</p><p><a href="${link}">Confirm my subscription</a></p><p>The link works for ${CONFIRM_DAYS} days. ${ignore}</p>`,
    });
  } catch (error) {
    await prisma.subscriber.updateMany({ where: { id }, data: { confirmationDueAt: new Date() } });
    throw error;
  }
}

/** Sends waiting confirmations, oldest first, until the limit or the time is used up. Callers must check for an admin. */
export async function sendWaitingConfirmations() {
  const stopAt = Date.now() + 20_000; // Well inside the host's request timeout.
  const queue = await prisma.subscriber.findMany({
    where: waiting,
    select: { id: true },
    orderBy: { confirmationDueAt: "asc" },
    take: 25,
  });
  const result = { sent: 0, failed: 0, blocked: null as string | null };
  for (const { id } of queue) {
    if (Date.now() > stopAt) break;
    result.blocked = (await takeSendSlot()).wait;
    if (result.blocked) break;
    try {
      await sendConfirmation(id);
      result.sent++;
    } catch (error) {
      console.error("Could not send a confirmation email", error);
      result.failed++;
    }
  }
  return result;
}

/** Activates the subscriber in a confirmation link. False when the link is not valid any more. */
export async function confirmSubscription(token: unknown) {
  const id = typeof token === "string" ? readToken(PURPOSE, token) : null;
  if (!id) return false;

  const now = new Date();
  const { count } = await prisma.subscriber.updateMany({
    where: { id, status: { in: ["PENDING", "UNSUBSCRIBED"] } },
    data: { status: "SUBSCRIBED", verifiedAt: now, subscribedAt: now, unsubscribedAt: null, confirmationDueAt: null },
  });
  if (count > 0) return true;
  // Pressing the button twice is still a success.
  return (await prisma.subscriber.count({ where: { id, status: "SUBSCRIBED" } })) > 0;
}

/**
 * Every issue must carry both: `link` in its text, and `headers` for the Unsubscribe button in mail apps.
 * They never expire, because people unsubscribe from old emails too.
 */
export function unsubscribeLinks(subscriberId: string) {
  const query = `token=${encodeURIComponent(createToken(UNSUBSCRIBE, subscriberId, "never"))}`;
  return {
    link: `${siteUrl()}/unsubscribe?${query}`,
    headers: {
      "List-Unsubscribe": `<${siteUrl()}/unsubscribe/one-click?${query}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

/** False only when the link is not valid. Someone already off the list is a success. */
export async function unsubscribe(token: unknown) {
  const id = typeof token === "string" ? readToken(UNSUBSCRIBE, token) : null;
  if (!id) return false;
  await prisma.subscriber.updateMany({
    where: { id, status: "SUBSCRIBED" },
    data: { status: "UNSUBSCRIBED", unsubscribedAt: new Date() },
  });
  return true;
}
