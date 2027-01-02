import assert from "node:assert/strict";
import { test } from "node:test";

import { readEvents } from "./email-report.ts";

const event = (data, rest) => ({
  eventType: "Microsoft.Communication.EmailDeliveryReportReceived",
  eventTime: "2027-01-02T00:22:20.822Z",
  data: {
    recipient: "Reader@Example.com",
    messageId: "ABC-1",
    status: "Delivered",
    deliveryStatusDetails: { statusMessage: "ok" },
    deliveryAttemptTimeStamp: "2027-01-02T00:22:20.2855749+00:00",
    ...data,
  },
  ...rest,
});

test("a delivery report is read", () => {
  assert.deepEqual(readEvents([event()]), {
    validationCode: undefined,
    reports: [
      {
        messageId: "abc-1",
        recipient: "reader@example.com",
        report: "DELIVERED",
        detail: "ok",
        at: new Date("2027-01-02T00:22:20.285Z"),
      },
    ],
  });
});

test("every status Azure documents is known", () => {
  const read = (status) => readEvents([event({ status })]).reports[0]?.report;
  assert.deepEqual(
    ["Delivered", "Expanded", "Bounced", "Suppressed", "FilteredSpam", "Quarantined", "Failed"].map(read),
    ["DELIVERED", "DELIVERED", "BOUNCED", "SUPPRESSED", "SPAM", "SPAM", "FAILED"],
  );
});

test("Azure's check of the address is recognised", () => {
  const check = { eventType: "Microsoft.EventGrid.SubscriptionValidationEvent", data: { validationCode: "code" } };
  assert.deepEqual(readEvents([check]), { validationCode: "code", reports: [] });
});

test("anything else is ignored without hiding the good reports around it", () => {
  const bad = [
    null,
    "text",
    {},
    { eventType: "Other" },
    event({ status: "toString" }),
    event({ status: "New" }),
    event({ messageId: 5 }),
    event({ recipient: undefined }),
    event({ deliveryAttemptTimeStamp: "soon" }),
  ];
  assert.equal(readEvents([...bad, event()]).reports.length, 1);
  for (const body of [null, {}, "[]", 5]) assert.equal(readEvents(body), null);
});

test("details are optional, shortened and safe to store", () => {
  const detail = (statusMessage) => readEvents([event({ deliveryStatusDetails: { statusMessage } })]).reports[0].detail;
  assert.equal(detail(undefined), null);
  assert.equal(detail("a\0b"), "ab");
  assert.equal(detail("x".repeat(900)).length, 500);
  assert.equal(readEvents([event({ deliveryStatusDetails: null })]).reports[0].detail, null);
});
