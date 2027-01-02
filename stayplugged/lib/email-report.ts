// Reads what Azure Event Grid posts to /api/email-reports. Pure, so `npm test` covers it.
// https://learn.microsoft.com/azure/event-grid/communication-services-email-events

const REPORTS = {
  Delivered: "DELIVERED",
  Expanded: "DELIVERED", // A group address took it and passes it on to its members.
  Bounced: "BOUNCED",
  Suppressed: "SUPPRESSED",
  FilteredSpam: "SPAM",
  Quarantined: "SPAM",
  Failed: "FAILED",
} as const;

export type EmailReport = {
  messageId: string;
  recipient: string;
  report: (typeof REPORTS)[keyof typeof REPORTS];
  detail: string | null;
  at: Date;
};

type Fields = Record<string, unknown>;
const fields = (value: unknown): Fields => (value && typeof value === "object" ? (value as Fields) : {});

/** Null when this is not a list of events. `validationCode` is set when Azure checks that the address is ours. */
export function readEvents(body: unknown) {
  if (!Array.isArray(body)) return null;
  const reports: EmailReport[] = [];
  let validationCode: string | undefined;
  for (const event of body.map(fields)) {
    const data = fields(event.data);
    if (event.eventType === "Microsoft.EventGrid.SubscriptionValidationEvent") {
      if (typeof data.validationCode === "string") validationCode = data.validationCode;
      continue;
    }
    if (event.eventType !== "Microsoft.Communication.EmailDeliveryReportReceived") continue;

    const { messageId, recipient, status } = data;
    const at = new Date(String(data.deliveryAttemptTimeStamp ?? event.eventTime));
    if (typeof messageId !== "string" || typeof recipient !== "string" || typeof status !== "string") continue;
    if (!Object.hasOwn(REPORTS, status) || Number.isNaN(Number(at))) continue;
    const { statusMessage } = fields(data.deliveryStatusDetails);
    reports.push({
      messageId: messageId.toLowerCase(),
      recipient: recipient.trim().toLowerCase(),
      report: REPORTS[status as keyof typeof REPORTS],
      // PostgreSQL cannot store the null character.
      detail: typeof statusMessage === "string" ? statusMessage.replaceAll("\0", "").slice(0, 500) || null : null,
      at,
    });
  }
  return { validationCode, reports };
}
