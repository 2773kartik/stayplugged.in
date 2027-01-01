"use server";

import type { TokenFormState } from "@/components/token-form";
import { unsubscribe } from "@/lib/newsletter";

export async function confirmUnsubscribe(_previous: TokenFormState, formData: FormData): Promise<TokenFormState> {
  try {
    if (await unsubscribe(formData.get("token"))) return { done: true };
  } catch (error) {
    console.error("Could not unsubscribe a reader", error);
    return { error: "Something went wrong and you are still subscribed. Please try again." };
  }
  return { error: "This link is not complete. Open the unsubscribe link in the email again." };
}
