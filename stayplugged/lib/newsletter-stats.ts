import "server-only";

import { prisma } from "@stayplugged/database";
import { countWaiting } from "./newsletter";

const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

/** Numbers for the admin newsletter page. Callers must check that the user is an admin. */
export async function getNewsletterStats() {
  const now = Date.now();
  const since = (ms: number) => ({ gte: new Date(now - ms) });
  const joined = (ms: number) => prisma.subscriber.count({ where: { status: "SUBSCRIBED", subscribedAt: since(ms) } });
  const failed = { error: { not: null }, createdAt: since(30 * DAY) };

  const [byStatus, joined7Days, joined30Days, sentLastHour, sent30Days, failed30Days, failures, waiting] = await Promise.all([
    prisma.subscriber.groupBy({ by: ["status"], _count: true }),
    joined(7 * DAY),
    joined(30 * DAY),
    prisma.emailLog.count({ where: { error: null, createdAt: since(HOUR) } }),
    prisma.emailLog.count({ where: { error: null, createdAt: since(30 * DAY) } }),
    prisma.emailLog.count({ where: failed }),
    prisma.emailLog.findMany({
      where: failed,
      select: { id: true, kind: true, error: true, createdAt: true, subscriber: { select: { email: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    countWaiting(),
  ]);

  const count = (status: (typeof byStatus)[number]["status"]) =>
    byStatus.find((group) => group.status === status)?._count ?? 0;
  return {
    readers: {
      subscribed: count("SUBSCRIBED"),
      pending: count("PENDING"),
      unsubscribed: count("UNSUBSCRIBED"),
      bounced: count("BOUNCED"),
      joined7Days,
      joined30Days,
    },
    emails: { sentLastHour, sent30Days, failed30Days },
    failures,
    waiting,
  };
}
