import "server-only";

import type { CurrentUser } from "./session";

/** Prisma filter: admins see every article, editors see their own. */
export function visibleTo(user: CurrentUser) {
  return user.role === "ADMIN" ? {} : { authorId: user.id };
}

/** Prisma filter: admins edit any article, editors only their own drafts. */
export function editableBy(user: CurrentUser) {
  return user.role === "ADMIN" ? {} : { authorId: user.id, status: "DRAFT" as const };
}
