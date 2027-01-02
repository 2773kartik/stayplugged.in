import assert from "node:assert/strict";
import { test } from "node:test";

import { EmailRefused } from "./azure-email.ts";
import { outcomeOf } from "./send-outcome.ts";

const refused = (status) => outcomeOf(new EmailRefused(status, "no"));
const broken = (code) => outcomeOf(new TypeError("fetch failed", { cause: { code } }));

test("only problems with one reader count against that reader", () => {
  assert.equal(refused(429), "wait");
  for (const status of [401, 403, 404]) assert.equal(refused(status), "stop");
  for (const status of [400, 413, 422]) assert.equal(refused(status), "failed");
});

test("an email is tried again only if it cannot have been sent", () => {
  for (const status of [500, 502, 503]) assert.equal(refused(status), "retry");
  for (const code of ["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"]) assert.equal(broken(code), "retry");
  assert.equal(refused(504), "unsure");
  assert.equal(broken("ECONNRESET"), "unsure");
  assert.equal(outcomeOf(new DOMException("timed out", "TimeoutError")), "unsure");
  for (const odd of [undefined, null, "x", new Error("x")]) assert.equal(outcomeOf(odd), "unsure");
});
