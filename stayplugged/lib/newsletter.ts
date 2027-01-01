import "server-only";

import { prisma } from "@stayplugged/database";
import { type Email, emailConfigured, sendEmail } from "./email";
import { createToken, readToken } from "./signed-token";

const DAY = 24 * 60 * 60_000;
const CONFIRM_DAYS = 7;
const LOG_DAYS = 90;
const PURPOSE = "newsletter-confirm";
const UNSUBSCRIBE = "newsletter-unsubscribe";

function siteUrl() {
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
async function sendLogged(subscriberId: string, kind: "CONFIRMATION", email: Email) {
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

/** Saves a pending subscriber and emails a confirmation link. Does nothing for active or bounced addresses. */
export async function requestSubscription(email: string) {
  // Forget people who never confirmed.
  await prisma.subscriber.deleteMany({
    where: { status: "PENDING", createdAt: { lt: new Date(Date.now() - CONFIRM_DAYS * DAY) } },
  });

  const subscriber = await prisma.subscriber.upsert({
    where: { email },
    create: { email, status: "PENDING", source: "WEBSITE" },
    update: {},
    select: { id: true, status: true },
  });
  if (subscriber.status !== "PENDING" && subscriber.status !== "UNSUBSCRIBED") return;

  const token = createToken(PURPOSE, subscriber.id, new Date(Date.now() + CONFIRM_DAYS * DAY));
  const link = `${siteUrl()}/subscribe/confirm?token=${encodeURIComponent(token)}`;
  const ignore = "If you did not ask for this, ignore this email and you will not hear from us again.";
  await sendLogged(subscriber.id, "CONFIRMATION", {
    to: email,
    subject: "Confirm your StayPlugged subscription",
    text: `Confirm that you want the StayPlugged newsletter:\n\n${link}\n\nThe link works for ${CONFIRM_DAYS} days. ${ignore}`,
    html: `<p>Confirm that you want the StayPlugged newsletter:</p><p><a href="${link}">Confirm my subscription</a></p><p>The link works for ${CONFIRM_DAYS} days. ${ignore}</p>`,
  });
}

/** Activates the subscriber in a confirmation link. False when the link is not valid any more. */
export async function confirmSubscription(token: unknown) {
  const id = typeof token === "string" ? readToken(PURPOSE, token) : null;
  if (!id) return false;

  const now = new Date();
  const { count } = await prisma.subscriber.updateMany({
    where: { id, status: { in: ["PENDING", "UNSUBSCRIBED"] } },
    data: { status: "SUBSCRIBED", verifiedAt: now, subscribedAt: now, unsubscribedAt: null },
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
