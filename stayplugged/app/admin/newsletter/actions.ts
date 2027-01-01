"use server";

import { revalidatePath } from "next/cache";

import { sendWaitingConfirmations } from "@/lib/newsletter";
import { getCurrentUser } from "@/lib/session";

export type SendState = { message?: string };

const emails = (count: number) => `${count} ${count === 1 ? "email" : "emails"}`;

export async function sendWaiting(): Promise<SendState> {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") return { message: "Only admins can send emails. Sign in again." };

  const { sent, failed, blocked } = await sendWaitingConfirmations();
  revalidatePath("/admin/newsletter");
  return {
    message: [
      `Sent ${emails(sent)}.`,
      failed > 0 && `${emails(failed)} failed; see the latest failures.`,
      blocked && `The sending limit is reached. Try again in ${blocked}.`,
    ].filter(Boolean).join(" "),
  };
}
