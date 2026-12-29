import type { Metadata } from "next";
import Link from "next/link";

import { AuthForm } from "@/components/auth/auth-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to save room projects and renders to your account.",
};

export default function LoginPage() {
  const configured = isSupabaseConfigured();

  return (
    <main className="studio-vignette flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-sm flex-col gap-5">
        <div className="flex flex-col gap-1">
          <p className="text-muted-foreground font-mono text-[10px] tracking-[0.18em] uppercase">
            Account
          </p>
          <h1 className="font-editorial text-2xl font-semibold">Sign in</h1>
          <p className="text-muted-foreground text-xs">
            Save projects to your account and reach them from any device.
          </p>
        </div>

        {!configured ? (
          <div className="border-warning/40 bg-warning/5 text-warning rounded-lg border px-3 py-2.5 text-[11px] leading-relaxed">
            <p className="font-medium">Cloud accounts are not configured.</p>
            <p className="mt-1 opacity-90">
              Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
              <code className="font-mono">.env.local</code>. The Studio still works locally.
            </p>
          </div>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Welcome back</CardTitle>
            <CardDescription>
              Use the email and password you registered with.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <AuthForm mode="signin" />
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
