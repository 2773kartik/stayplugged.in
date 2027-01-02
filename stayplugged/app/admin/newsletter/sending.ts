import { ISSUE_EMAILS_PER_HOUR } from "@/lib/email-rates";

/** Set for one page load, so sending starts right after an admin confirms it, and never again by itself. */
export const AUTO_START = "send-issue";

/** Roughly how long this many emails take, in words. */
export function sendingTime(emails: number) {
  const hours = Math.ceil(emails / ISSUE_EMAILS_PER_HOUR) - 1;
  if (hours < 1) return "a few minutes";
  return hours === 1 ? "about an hour" : `about ${hours} hours`;
}
