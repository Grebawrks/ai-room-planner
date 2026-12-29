import type { Metadata } from "next";
import Link from "next/link";

import { AuthForm } from "@/components/auth/auth-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create an account to save room projects to the cloud.",
};

export default function RegisterPage() {
  const configured = isSupabaseConfigured();

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-5 py-16">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Create account</h1>
        <p className="text-muted-foreground text-sm">
          An account keeps your projects and reference photos in the cloud.
        </p>
      </header>

      {!configured ? (
        <div className="border-warning/40 bg-warning/5 text-warning rounded-lg border p-4 text-sm">
          <p className="font-medium">Cloud accounts are not configured.</p>
          <p className="mt-1 text-xs opacity-90">
            Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
            <code className="font-mono">.env.local</code> to enable registration.
          </p>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>New account</CardTitle>
          <CardDescription>
            If email confirmation is enabled in Supabase, you will receive a link to click
            before your first sign in.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AuthForm mode="signup" />
        </CardContent>
      </Card>

      <p className="text-muted-foreground text-center text-xs">
        <Link href="/designer" className="hover:text-foreground underline">
          Continue without an account
        </Link>{" "}
        &middot; projects stay in this browser
      </p>
    </main>
  );
}
