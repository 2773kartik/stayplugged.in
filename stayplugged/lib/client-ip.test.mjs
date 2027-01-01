import assert from "node:assert/strict";
import { test } from "node:test";

import { clientIp } from "./client-ip.ts";

const ip = (headers) => clientIp(new Headers(headers));

test("uses only the last x-forwarded-for entry, which visitors cannot set", () => {
  assert.equal(ip({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" }), "1.2.3.4");
  assert.equal(ip({ "x-real-ip": "6.6.6.6", "x-azure-clientip": "6.6.6.6" }), "unknown");
});

test("ignores the port, which changes on every connection", () => {
  assert.equal(ip({ "x-forwarded-for": "1.2.3.4:5678" }), "1.2.3.4");
  assert.equal(ip({ "x-forwarded-for": "[2001:db8::1]:5678" }), "2001:db8::1");
  assert.equal(ip({ "x-forwarded-for": "2001:db8::1" }), "2001:db8::1");
});

test("missing or empty header", () => {
  assert.equal(ip({}), "unknown");
  assert.equal(ip({ "x-forwarded-for": "" }), "unknown");
});
