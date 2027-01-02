import { createHash, createHmac } from "node:crypto";

type Message = {
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html: string;
  headers?: Record<string, string>;
  /** A UUID. Delivery reports about this email carry it. */
  messageId: string;
};

/** Azure answered, and did not accept the email. */
export class EmailRefused extends Error {
  // Written out, because Node's test runner cannot strip parameter properties.
  status: number;
  constructor(status: number, detail: string) {
    super(`Azure refused the email (${status}): ${detail}`);
    this.status = status;
  }
}

/** Splits "endpoint=https://...;accesskey=..." as shown under Keys in the Azure portal. */
export function parseConnectionString(value: string) {
  const endpoint = value.match(/(?:^|;)\s*endpoint=([^;]+)/i)?.[1].trim();
  const key = value.match(/(?:^|;)\s*accesskey=([^;]+)/i)?.[1].trim();
  if (!endpoint || !key) throw new Error("AZURE_EMAIL_CONNECTION_STRING is not a valid connection string.");
  return { endpoint, key };
}

/**
 * Queues one email with Azure Communication Services. Resolves when Azure accepts it, which is before delivery.
 * A single signed request, so the Azure SDK is not needed:
 * https://learn.microsoft.com/azure/communication-services/tutorials/hmac-header-tutorial
 */
export async function sendWithAzure(connectionString: string, message: Message) {
  const { endpoint, key } = parseConnectionString(connectionString);
  const url = new URL("/emails:send?api-version=2025-09-01", endpoint);
  const body = JSON.stringify({
    senderAddress: message.from,
    recipients: { to: [{ address: message.to }] },
    content: { subject: message.subject, plainText: message.text, html: message.html },
    replyTo: message.replyTo ? [{ address: message.replyTo }] : undefined,
    headers: message.headers,
    userEngagementTrackingDisabled: true, // Tracking would rewrite the links.
  });

  const date = new Date().toUTCString();
  const hash = createHash("sha256").update(body).digest("base64");
  const signature = createHmac("sha256", Buffer.from(key, "base64"))
    .update(`POST\n${url.pathname}${url.search}\n${date};${url.host};${hash}`)
    .digest("base64");

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Operation-Id": message.messageId,
      "x-ms-date": date,
      "x-ms-content-sha256": hash,
      Authorization: `HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature=${signature}`,
    },
    body,
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 202) return;
  const detail = (await response.text()).slice(0, 500);
  throw new EmailRefused(response.status, detail);
}
