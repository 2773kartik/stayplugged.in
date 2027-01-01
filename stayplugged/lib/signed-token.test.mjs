import assert from "node:assert/strict";
import { test } from "node:test";

import { createToken, readToken } from "./signed-token.ts";

process.env.NEWSLETTER_LINK_SECRET = "test-only";
const later = new Date(Date.now() + 60_000);

test("a valid token returns its ID", () => {
  assert.equal(readToken("confirm", createToken("confirm", "abc", later)), "abc");
});

test("expired, altered, malformed and wrong-purpose tokens are refused", () => {
  const token = createToken("confirm", "abc", later);
  assert.equal(readToken("confirm", createToken("confirm", "abc", new Date(Date.now() - 1))), null);
  assert.equal(readToken("confirm", token.replace("abc", "abd")), null);
  assert.equal(readToken("confirm", token.replace(/\.\d+\./, `.${later.getTime() + 999_999}.`)), null);
  assert.equal(readToken("unsubscribe", token), null);
  for (const bad of ["", "a.b", "a.b.c", "a.b.c.d", `${token}.x`]) assert.equal(readToken("confirm", bad), null);
});

test("a token can last forever, but an expiry cannot be swapped for it", () => {
  const farFuture = new Date("2999-01-01");
  assert.equal(readToken("unsubscribe", createToken("unsubscribe", "abc", "never"), farFuture), "abc");
  assert.equal(readToken("confirm", createToken("confirm", "abc", later).replace(/\.\d+\./, ".never.")), null);
});

test("a token signed with another secret is refused", () => {
  const token = createToken("confirm", "abc", later);
  process.env.NEWSLETTER_LINK_SECRET = "other";
  assert.equal(readToken("confirm", token), null);
  process.env.NEWSLETTER_LINK_SECRET = "test-only";
});
