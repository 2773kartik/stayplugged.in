import "server-only";

import { createHmac } from "node:crypto";

import { prisma } from "@stayplugged/database";

export type Limit = { key: string; max: number; windowMs: number };

/** Hashed so the table holds no email or IP addresses. */
function hashKey(key: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set.");
  return createHmac("sha256", secret).update(`rate-limit:${key}`).digest("hex");
}

/**
 * Counts one attempt against every limit. Returns null when any limit is already used up.
 * Call `succeeded` after a good attempt: it forgets this attempt and everything counted under the first limit.
 *
 * Counted in the database because the site can run as several copies that share no memory. The attempt is
 * recorded before it is checked, so many requests sent at once cannot all pass.
 */
export async function takeAttempt(limits: [Limit, ...Limit[]]) {
  const now = new Date();
  const entries = limits.map(({ key, max, windowMs }) => ({
    key: hashKey(key),
    max,
    expiresAt: new Date(now.getTime() + windowMs),
  }));

  await prisma.rateLimitHit.deleteMany({ where: { expiresAt: { lte: now } } });
  const hits = await prisma.rateLimitHit.createManyAndReturn({
    data: entries.map(({ key, expiresAt }) => ({ key, expiresAt })),
    select: { id: true },
  });
  const ids = hits.map((hit) => hit.id);

  const counts = await Promise.all(
    entries.map(({ key }) => prisma.rateLimitHit.count({ where: { key, expiresAt: { gt: now } } })),
  );
  if (counts.some((count, index) => count > entries[index].max)) {
    // Blocked attempts do not count, so a block always ends.
    await prisma.rateLimitHit.deleteMany({ where: { id: { in: ids } } });
    return null;
  }

  return {
    async succeeded() {
      await prisma.rateLimitHit.deleteMany({ where: { OR: [{ id: { in: ids } }, { key: entries[0].key }] } });
    },
  };
}

/** When `wanted` more attempts will fit under every limit. In the past or now if they already do. Counts nothing. */
export async function roomAt(limits: Limit[], wanted: number) {
  const now = new Date();
  const times = await Promise.all(
    limits.map(async ({ key, max }) => {
      const where = { key: hashKey(key), expiresAt: { gt: now } };
      const over = (await prisma.rateLimitHit.count({ where })) + Math.min(wanted, max) - max;
      if (over <= 0) return now;
      // Enough room once this many of the oldest have expired.
      const last = await prisma.rateLimitHit.findFirst({ where, orderBy: { expiresAt: "asc" }, skip: over - 1 });
      return last?.expiresAt ?? now;
    }),
  );
  return new Date(Math.max(...times.map(Number)));
}
