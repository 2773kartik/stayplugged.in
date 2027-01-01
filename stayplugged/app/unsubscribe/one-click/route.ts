import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

import { unsubscribe } from "@/lib/newsletter";

/** Called by mail apps when the reader presses their built-in Unsubscribe button (RFC 8058). */
export async function POST(request: NextRequest) {
  const done = await unsubscribe(request.nextUrl.searchParams.get("token"));
  return new Response(done ? "Unsubscribed" : "Invalid link", { status: done ? 200 : 400 });
}

/** Some mail apps open the address in a browser instead. */
export function GET(request: NextRequest) {
  redirect(`/unsubscribe?token=${encodeURIComponent(request.nextUrl.searchParams.get("token") ?? "")}`);
}
