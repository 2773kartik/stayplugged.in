import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

import { saveReport } from "@/lib/delivery-reports";
import { readEvents } from "@/lib/email-report";

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Azure Event Grid posts delivery reports here. Anything but a 2xx makes it try again, except 400, 401 and 403. */
export async function POST(request: NextRequest) {
  const key = process.env.EMAIL_REPORTS_KEY;
  if (!key) return new Response("Not set up", { status: 503 });
  if (!timingSafeEqual(digest(request.nextUrl.searchParams.get("key") ?? ""), digest(key))) {
    return new Response("Wrong key", { status: 401 });
  }

  const events = readEvents(await request.json().catch(() => null));
  if (!events) return new Response("Not a list of events", { status: 400 });
  // Sent once, when the subscription is created.
  if (events.validationCode) return Response.json({ validationResponse: events.validationCode });
  for (const report of events.reports) await saveReport(report);
  return new Response("Saved");
}
