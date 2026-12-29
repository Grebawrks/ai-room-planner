"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { signInAction, signUpAction } from "@/lib/auth/actions";
import { initialAuthState, type AuthFormState } from "@/lib/auth/auth-form-state";

interface AuthFormProps {
  mode: "signin" | "signup";
}

/**
 * Shared sign in / sign up form.
 *
 * Both modes use the same Server Action contract (`AuthFormState`), so the
 * validation and error rendering live here once instead of twice.
 */
export function AuthForm({ mode }: AuthFormProps) {
  const isSignUp = mode === "signup";
  const action = isSignUp ? signUpAction : signInAction;

  const [state, formAction, isPending] = useActionState<AuthFormState, FormData>(
    action,
    initialAuthState,
  );

  const errorFor = (field: string) => state.fieldErrors[field]?.[0];

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {state.message ? (
        <p
          role="alert"
          className={
            state.status === "success"
              ? "bg-success/10 text-success rounded-lg px-4 py-3 text-sm"
              : "bg-danger/10 text-danger rounded-lg px-4 py-3 text-sm"
          }
        >
          {state.message}
        </p>
      ) : null}

      <Field label="Email" htmlFor="email" error={errorFor("email")}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@example.com"
          aria-invalid={errorFor("email") ? true : undefined}
        />
      </Field>

      <Field
        label="Password"
        htmlFor="password"
        error={errorFor("password")}
        hint={isSignUp ? "At least 8 characters." : undefined}
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={isSignUp ? "new-password" : "current-password"}
          required
          minLength={8}
          aria-invalid={errorFor("password") ? true : undefined}
        />
      </Field>

      {isSignUp ? (
        <Field
          label="Confirm password"
          htmlFor="passwordConfirmation"
          error={errorFor("passwordConfirmation")}
        >
          <Input
            id="passwordConfirmation"
            name="passwordConfirmation"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            aria-invalid={errorFor("passwordConfirmation") ? true : undefined}
          />
        </Field>
      ) : null}

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending
          ? isSignUp
            ? "Creating account…"
            : "Signing in…"
          : isSignUp
            ? "Create account"
            : "Sign in"}
      </Button>

      <p className="text-muted-foreground text-center text-sm">
        {isSignUp ? (
          <>
            Already have an account?{" "}
            <Link href="/login" className="text-primary font-medium hover:underline">
              Sign in
            </Link>
          </>
        ) : (
          <>
            No account yet?{" "}
            <Link href="/register" className="text-primary font-medium hover:underline">
              Create one
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
