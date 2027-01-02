import "server-only";

import { prisma } from "@stayplugged/database";
import type { EmailReport } from "./email-report";

export const REPORT_LABEL = {
  DELIVERED: "Delivered",
  BOUNCED: "Bounced: this address does not work",
  SUPPRESSED: "Not tried: this address bounced before",
  SPAM: "Blocked as spam",
  FAILED: "Not delivered",
} satisfies Record<EmailReport["report"], string>;

/**
 * Saves what happened to an email after the provider accepted it.
 * Reports can arrive twice and in any order, so only a newer one replaces what is there.
 */
export async function saveReport({ messageId, recipient, report, detail, at }: EmailReport) {
  const newer = { messageId, OR: [{ reportedAt: null }, { reportedAt: { lt: at } }] };
  const data = { report, reportDetail: detail, reportedAt: at, error: null };
  await prisma.emailLog.updateMany({ where: newer, data });
  // A report proves that the email went out, which also settles the ones we were unsure about.
  // The address is compared because members of a group address get reports of their own.
  await prisma.newsletterDelivery.updateMany({
    where: { ...newer, subscriber: { email: recipient } },
    data: { ...data, status: "SENT", retryAt: null },
  });

  // Only a permanent bounce takes someone off the list. An old report does not undo a later confirmation.
  if (report !== "BOUNCED") return;
  await prisma.subscriber.updateMany({
    where: {
      email: recipient,
      status: { in: ["PENDING", "SUBSCRIBED"] },
      OR: [{ verifiedAt: null }, { verifiedAt: { lt: at } }],
    },
    data: { status: "BOUNCED", confirmationDueAt: null },
  });
}
