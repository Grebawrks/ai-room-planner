import type { Metadata } from "next";
import Link from "next/link";

import { AuthForm } from "@/components/auth/auth-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create an account to save room projects to the cloud.",
};

export default function RegisterPage() {
  const configured = isSupabaseConfigured();

  return (
    <main className="studio-vignette flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-sm flex-col gap-5">
        <div className="flex flex-col gap-1">
          <p className="text-muted-foreground font-mono text-[10px] tracking-[0.18em] uppercase">
            Account
          </p>
          <h1 className="font-editorial text-2xl font-semibold">Create account</h1>
          <p className="text-muted-foreground text-xs">
            An account keeps your projects and reference photos in the cloud.
          </p>
        </div>

        {!configured ? (
          <div className="border-warning/40 bg-warning/5 text-warning rounded-lg border px-3 py-2.5 text-[11px] leading-relaxed">
            <p className="font-medium">Cloud accounts are not configured.</p>
            <p className="mt-1 opacity-90">
              Add your Supabase keys to <code className="font-mono">.env.local</code> to
              enable registration.
            </p>
          </div>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>New account</CardTitle>
            <CardDescription>
              If email confirmation is enabled in Supabase you will receive a link to click
              before your first sign in.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <AuthForm mode="signup" />
          </CardContent>
        </Card>

        <p className="text-muted-foreground text-center text-[11px]">
          <Link href="/designer" className="hover:text-foreground underline">
            Continue without an account
          </Link>{" "}
          &middot; projects stay in this browser
        </p>
      </div>
    </main>
  );
}
