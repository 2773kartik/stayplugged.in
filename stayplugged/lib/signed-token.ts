import { createHmac, timingSafeEqual } from "node:crypto";

// Links in emails carry a signed token instead of a stored one, so there is nothing to look up or clean up.
function sign(purpose: string, payload: string) {
  // Not AUTH_SECRET: that one must be replaceable without breaking unsubscribe links already sent.
  const secret = process.env.NEWSLETTER_LINK_SECRET;
  if (!secret) throw new Error("NEWSLETTER_LINK_SECRET is not set.");
  return createHmac("sha256", secret).update(`${purpose}:${payload}`).digest("base64url");
}

/** `purpose` keeps a token made for one kind of link from working in another. */
export function createToken(purpose: string, id: string, expiresAt: Date | "never") {
  const payload = `${id}.${expiresAt === "never" ? expiresAt : expiresAt.getTime()}`;
  return `${payload}.${sign(purpose, payload)}`;
}

/** The ID in a valid, unexpired token, or null. */
export function readToken(purpose: string, token: string, now = new Date()) {
  const [id, expires, signature, ...rest] = token.split(".");
  if (!id || !expires || !signature || rest.length > 0) return null;
  const expected = Buffer.from(sign(purpose, `${id}.${expires}`));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return expires === "never" || Number(expires) > now.getTime() ? id : null;
}
