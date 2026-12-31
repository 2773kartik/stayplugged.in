"use server";

import { signIn } from "@/auth";
import { AuthError } from "next-auth";

export type LoginState = { error?: string; email?: string };

export async function login(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = formData.get("email");

  try {
    await signIn("credentials", {
      email,
      password: formData.get("password"),
      redirectTo: "/admin",
    });
    return {};
  } catch (error) {
    // A successful login throws a redirect, which must be rethrown.
    if (!(error instanceof AuthError)) throw error;

    return {
      error:
        error.type === "CredentialsSignin"
          ? "Invalid email or password."
          : "Sign in is unavailable right now. Please try again later.",
      email: typeof email === "string" ? email : undefined,
    };
  }
}
