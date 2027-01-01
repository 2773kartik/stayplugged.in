import "server-only";

type Email = { to: string; subject: string; text: string; html: string };

export function emailConfigured() {
  return process.env.EMAIL_TRANSPORT === "console";
}

/**
 * The only place that sends email, so the provider can be swapped here.
 * "console" prints emails instead of sending them. It is for local development: links in emails end up in the log.
 */
export async function sendEmail({ to, subject, text }: Email) {
  if (!emailConfigured()) throw new Error("No email provider is configured.");
  console.log(`\n--- Email to ${to}\nSubject: ${subject}\n\n${text}\n---\n`);
}
