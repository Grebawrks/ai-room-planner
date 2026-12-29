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
  title: "Sign in",
  description: "Sign in to save room projects to your account.",
};

export default function LoginPage() {
  const configured = isSupabaseConfigured();

  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-6 px-5 py-16">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
        <p className="text-muted-foreground text-sm">
          Save projects to your account and reach them from any device.
        </p>
      </header>

      {!configured ? (
        <div className="border-warning/40 bg-warning/5 text-warning rounded-lg border p-4 text-sm">
          <p className="font-medium">Cloud accounts are not configured.</p>
          <p className="mt-1 text-xs opacity-90">
            Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
            <code className="font-mono">.env.local</code> to enable sign in. The designer
            and My Projects continue to work locally in the meantime.
          </p>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Welcome back</CardTitle>
          <CardDescription>Use the email and password you registered with.</CardDescription>
        </CardHeader>
        <CardContent>
          <AuthForm mode="signin" />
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
