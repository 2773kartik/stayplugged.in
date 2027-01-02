import "server-only";

import { sendWithAzure } from "./azure-email";

export type Email = { to: string; subject: string; text: string; html: string; headers?: Record<string, string>; messageId: string };

const printOnly = () => process.env.EMAIL_TRANSPORT === "console";

export function emailConfigured() {
  return printOnly() || Boolean(process.env.AZURE_EMAIL_CONNECTION_STRING && process.env.EMAIL_FROM);
}

/**
 * The only place that sends email, so the provider can be swapped here.
 * EMAIL_TRANSPORT=console prints emails instead. It is for local development: links in emails end up in the log.
 */
export async function sendEmail(email: Email) {
  if (printOnly()) {
    console.log(`\n--- Email to ${email.to}\nSubject: ${email.subject}\n\n${email.text}\n---\n`);
    return;
  }
  const { AZURE_EMAIL_CONNECTION_STRING: connection, EMAIL_FROM: from, EMAIL_REPLY_TO: replyTo } = process.env;
  if (!connection || !from) throw new Error("No email provider is configured.");
  await sendWithAzure(connection, { ...email, from, replyTo });
}
