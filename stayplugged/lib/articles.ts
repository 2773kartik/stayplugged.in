// Who can do what to an article. Pure, so `npm test` covers it without a database.
import type { Role } from "@stayplugged/database";

type User = { id: string; role: Role };
type Status = "DRAFT" | "REVIEW" | "PUBLISHED";

/** Prisma filter: admins see every article, editors see their own. */
export function visibleTo(user: User) {
  return user.role === "ADMIN" ? {} : { authorId: user.id };
}

/** Prisma filter: admins edit any article, editors only their own drafts. */
export function editableBy(user: User) {
  return user.role === "ADMIN" ? {} : { authorId: user.id, status: "DRAFT" as const };
}

/** `editableBy` for an article that is already loaded. */
export function canEdit(user: User, article: { authorId: string; status: Status }) {
  return user.role === "ADMIN" || (article.authorId === user.id && article.status === "DRAFT");
}

/** Every allowed status change. Anything not listed here cannot happen. */
export const MOVES = {
  submit: { from: "DRAFT", to: "REVIEW", adminOnly: false },
  return: { from: "REVIEW", to: "DRAFT", adminOnly: false },
  publish: { from: "REVIEW", to: "PUBLISHED", adminOnly: true },
  takeDown: { from: "PUBLISHED", to: "DRAFT", adminOnly: true },
} as const satisfies Record<string, { from: Status; to: Status; adminOnly: boolean }>;

export type Move = keyof typeof MOVES;

export function isMove(value: unknown): value is Move {
  return typeof value === "string" && Object.hasOwn(MOVES, value);
}

/** Admins can make any listed move. Editors can submit and take back their own articles. */
export function canMove(user: User, article: { authorId: string; status: Status }, move: Move) {
  const { from, adminOnly } = MOVES[move];
  if (article.status !== from) return false;
  return user.role === "ADMIN" || (!adminOnly && article.authorId === user.id);
}

/** How many stories the home page shows. */
export const MAX_FEATURED = 6;

/** Only admins choose what the home page features, and only from published articles. */
export function canFeature(user: User, article: { status: Status }) {
  return user.role === "ADMIN" && article.status === "PUBLISHED";
}

/** What an article still needs before it can leave draft, or null. */
export function missingForReview(article: {
  summary: string;
  contentMd: string;
  coverImage: { alt: string | null } | null;
}) {
  if (!article.summary.trim()) return "Add a summary first.";
  if (!article.contentMd.trim()) return "Write the article first.";
  if (article.coverImage && !article.coverImage.alt?.trim()) return "Describe the cover image first.";
  return null;
}
