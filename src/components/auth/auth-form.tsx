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

/** Shared sign in / sign up form, styled for the dark studio theme. */
export function AuthForm({ mode }: AuthFormProps) {
  const isSignUp = mode === "signup";
  const action = isSignUp ? signUpAction : signInAction;

  const [state, formAction, isPending] = useActionState<AuthFormState, FormData>(
    action,
    initialAuthState,
  );

  const errorFor = (field: string) => state.fieldErrors[field]?.[0];

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {state.message ? (
        <p
          role="alert"
          className={
            state.status === "success"
              ? "border-success/40 bg-success/10 text-success rounded-lg border px-3 py-2 text-xs"
              : "border-danger/40 bg-danger/10 text-danger rounded-lg border px-3 py-2 text-xs"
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

      <Button type="submit" size="md" disabled={isPending} className="mt-1 w-full">
        {isPending
          ? isSignUp
            ? "Creating account…"
            : "Signing in…"
          : isSignUp
            ? "Create account"
            : "Sign in"}
      </Button>

      <p className="text-muted-foreground text-center text-xs">
        {isSignUp ? (
          <>
            Already have an account?{" "}
            <Link href="/login" className="text-primary hover:underline">
              Sign in
            </Link>
          </>
        ) : (
          <>
            No account yet?{" "}
            <Link href="/register" className="text-primary hover:underline">
              Create one
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
