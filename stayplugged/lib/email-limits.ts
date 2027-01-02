import "server-only";

import { ALL, KINDS } from "./email-rates";
import { type Limit, roomAt, takeAttempt } from "./rate-limit";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

type Kind = keyof typeof KINDS;

const limits = (kind: Kind, unit: "minute" | "hour"): [Limit, Limit] => {
  const windowMs = unit === "minute" ? MINUTE : HOUR;
  return [
    { key: `email-${unit}:${kind}`, max: KINDS[kind][unit], windowMs },
    { key: `email-${unit}`, max: ALL[unit], windowMs },
  ];
};

/** Takes one place in the sending limits. Returns null, or how long to wait. Call it before every email. */
export async function takeEmailSlot(kind: Kind) {
  if (!(await takeAttempt(limits(kind, "minute")))) return "a minute";
  if (!(await takeAttempt(limits(kind, "hour")))) return "an hour";
  return null;
}

/** When this many emails of one kind can be sent. */
export function emailRoomAt(kind: Kind, wanted: number) {
  return roomAt([...limits(kind, "minute"), ...limits(kind, "hour")], wanted);
}
