"use server";

import { redirect } from "next/navigation";

import type { AuthFormState } from "@/lib/auth/auth-form-state";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Authentication Server Actions.
 *
 * Every action degrades gracefully: when Supabase is not configured they return
 * a clear "local mode" message instead of throwing, so the forms remain usable
 * for explaining the situation rather than crashing.
 */

const MIN_PASSWORD_LENGTH = 8;
const NOT_CONFIGURED_MESSAGE =
  "Cloud accounts are not configured yet. Add your Supabase keys to .env.local to enable sign in. The designer and My Projects still work locally.";

function readField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

/** Basic validation shared by sign in and sign up. */
function validateCredentials(
  email: string,
  password: string,
  confirmation?: string,
): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};

  if (email.length === 0) {
    fieldErrors.email = ["Enter your email address."];
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fieldErrors.email = ["That does not look like a valid email address."];
  }

  if (password.length === 0) {
    fieldErrors.password = ["Enter your password."];
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    fieldErrors.password = [
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
    ];
  }

  if (confirmation !== undefined && confirmation !== password) {
    fieldErrors.passwordConfirmation = ["The two passwords do not match."];
  }

  return fieldErrors;
}

/** Sign in with email and password. */
export async function signInAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE, fieldErrors: {} };
  }

  const email = readField(formData, "email");
  const password = readField(formData, "password");
  const fieldErrors = validateCredentials(email, password);

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors,
    };
  }

  const supabase = await createSupabaseServerClient();

  if (supabase === null) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE, fieldErrors: {} };
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    // Deliberately vague: never reveal whether the address exists.
    return {
      status: "error",
      message: "Sign in failed. Check your email and password and try again.",
      fieldErrors: {},
    };
  }

  redirect("/projects");
}

/** Create an account with email and password. */
export async function signUpAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE, fieldErrors: {} };
  }

  const email = readField(formData, "email");
  const password = readField(formData, "password");
  const confirmation = readField(formData, "passwordConfirmation");
  const fieldErrors = validateCredentials(email, password, confirmation);

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors,
    };
  }

  const supabase = await createSupabaseServerClient();

  if (supabase === null) {
    return { status: "error", message: NOT_CONFIGURED_MESSAGE, fieldErrors: {} };
  }

  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) {
    return {
      status: "error",
      message:
        error.message.length > 0
          ? error.message
          : "The account could not be created. Try again in a moment.",
      fieldErrors: {},
    };
  }

  // With email confirmation enabled Supabase returns no session; the user has to
  // click the link in their inbox before they can sign in.
  if (data.session === null) {
    return {
      status: "success",
      message:
        "Account created. Check your inbox and click the confirmation link, then sign in.",
      fieldErrors: {},
    };
  }

  redirect("/projects");
}

/** Sign out and return to the home page. */
export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();

  if (supabase !== null) {
    await supabase.auth.signOut();
  }

  redirect("/");
}
