// What to do after an email could not be sent. Pure, so `npm test` covers it.

export const MAX_ATTEMPTS = 3;

/**
 * - `wait`: over the provider's limit. The reader stays in the queue.
 * - `stop`: nobody would get this email now, for example because of a wrong key. The reader stays in the queue.
 * - `retry`: it was not sent, and may work in a moment.
 * - `failed`: this reader's email was refused.
 * - `unsure`: it may have been sent, so trying again could send it twice.
 */
export type Outcome = "wait" | "stop" | "retry" | "failed" | "unsure";

// The connection was never made.
const NOT_SENT = ["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"];

export function outcomeOf(error: unknown): Outcome {
  const { status, cause } = (error ?? {}) as { status?: unknown; cause?: { code?: unknown } };
  // An `EmailRefused` from azure-email.ts.
  if (typeof status === "number") {
    if (status === 429) return "wait";
    if ([401, 403, 404].includes(status)) return "stop";
    if ([500, 502, 503].includes(status)) return "retry";
    return status > 503 ? "unsure" : "failed";
  }
  return NOT_SENT.includes(String(cause?.code)) ? "retry" : "unsure";
}
