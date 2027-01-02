"use server";

import { headers } from "next/headers";
import { after } from "next/server";

import type { TokenFormState } from "@/components/token-form";
import { clientIp } from "@/lib/client-ip";
import { takeEmailSlot } from "@/lib/email-limits";
import {
  confirmSubscription,
  countWaiting,
  parseEmail,
  saveSignup,
  sendConfirmation,
  signupSiteKey,
} from "@/lib/newsletter";
import { takeAttempt } from "@/lib/rate-limit";
import { passedBotCheck } from "@/lib/turnstile";

const MINUTE = 60_000;
const MAX_WAITING = 1000;
const BUSY = "Too many signups right now. Please try again in an hour.";

export type SubscribeInput = { email: string; token: string; website: string };
export type SubscribeResult = { ok: true; delayed?: boolean } | { ok: false; error: string };

export async function subscribe(input: SubscribeInput): Promise<SubscribeResult> {
  if (!signupSiteKey()) return { ok: false, error: "Signup is not available right now." };

  const raw = (input ?? {}) as Record<string, unknown>;
  // People cannot see this field. Bots that fill it in are told it worked.
  if (raw.website) return { ok: true };

  const email = parseEmail(raw.email);
  if (!email) return { ok: false, error: "Enter a valid email address." };

  // Before any database work, so most bot traffic stops here.
  if (!(await passedBotCheck(raw.token))) {
    return { ok: false, error: "We could not check that you are human. Please try again." };
  }

  // Generous per address, because mobile networks put many people behind one IP.
  const ip = clientIp(await headers());
  if (!(await takeAttempt([{ key: `signup-ip:${ip}`, max: 20, windowMs: 60 * MINUTE }]))) {
    return { ok: false, error: BUSY };
  }
  const attempt = await takeAttempt([{ key: `signup-email:${email}`, max: 1, windowMs: 15 * MINUTE }]);
  // Already sent one a moment ago: same reply, no second email.
  if (!attempt) return { ok: true };
  // Over the sending limit, they are saved and an admin sends the email later. Capped so bots cannot fill the list.
  const delayed = (await takeEmailSlot("confirmation")) !== null;
  if (delayed && (await countWaiting()) >= MAX_WAITING) {
    await attempt.succeeded();
    return { ok: false, error: BUSY };
  }

  // After the reply, so neither its wording nor its timing reveals who is subscribed.
  after(async () => {
    try {
      const id = await saveSignup(email);
      if (id && !delayed) await sendConfirmation(id);
    } catch (error) {
      console.error("Could not send a confirmation email", error);
      await attempt.succeeded(); // Lets them try again straight away.
    }
  });
  return { ok: true, delayed };
}

export async function confirm(_previous: TokenFormState, formData: FormData): Promise<TokenFormState> {
  return (await confirmSubscription(formData.get("token")))
    ? { done: true }
    : { error: "This link has expired or is not complete. Sign up again to get a new one." };
}
