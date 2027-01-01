/**
 * The visitor's address for rate limiting, or "unknown".
 * Visitors can send their own x-forwarded-for, and Azure adds the address it saw at the end, so only the last entry counts.
 */
export function clientIp(headers: Headers) {
  const last = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  // Azure may add a port: "1.2.3.4:5678" or "[2001:db8::1]:5678".
  return last.replace(/^\[(.+)\](:\d+)?$/, "$1").replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, "$1") || "unknown";
}
