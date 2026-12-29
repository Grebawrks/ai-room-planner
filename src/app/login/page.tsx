import type { Metadata } from "next";
import Link from "next/link";

import { AuthForm } from "@/components/auth/auth-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to save room projects and renders to your account.",
};

/**
 * Sign in, presented as a gallery admission card.
 *
 * Two columns on wide screens: the form, and a photographic panel that keeps the
 * account screen from feeling like a utility page. The photo is a local style
 * image, so the panel still renders with no network.
 */
export default function LoginPage() {
  const configured = isSupabaseConfigured();

  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-5 py-14 sm:px-8">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-[0_1px_2px_rgb(24_23_21/0.04)] lg:grid-cols-[1fr_1fr]">
        {/* Photographic half */}
        <div className="bg-surface-muted relative hidden min-h-[30rem] lg:block">
          {/* eslint-disable-next-line @next/next/no-img-element -- local static photo */}
          <img
            src="/styles/luxury.jpg"
            alt="Warm luxury interior with stone, velvet and brushed brass details"
            className="absolute inset-0 size-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#181715]/75 via-[#181715]/15 to-transparent"
          />
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-8">
            <p className="font-mono text-[9px] tracking-[0.2em] text-white/70 uppercase">
              Studio access
            </p>
            <p className="font-editorial text-2xl leading-tight font-medium text-white">
              Keep every project, photo and render in one place.
            </p>
          </div>
        </div>

        {/* Form half */}
        <div className="flex flex-col gap-6 p-7 sm:p-10">
          <div className="flex flex-col gap-2">
            <p className="text-muted-foreground font-mono text-[9px] tracking-[0.2em] uppercase">
              Account
            </p>
            <h1 className="font-editorial text-3xl font-medium tracking-tight">Sign in</h1>
            <p className="text-muted-foreground text-[13px] leading-relaxed">
              Save projects to your account and reach them from any device.
            </p>
          </div>

          {!configured ? (
            <div className="border-warning/30 bg-warning/8 text-warning rounded-lg border px-3.5 py-3 text-[11px] leading-relaxed">
              <p className="font-medium">Cloud accounts are not configured.</p>
              <p className="mt-1 opacity-90">
                Add <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
                <code className="font-mono">.env.local</code>. The Studio still works locally.
              </p>
            </div>
          ) : null}

          <Card className="border-0 shadow-none">
            <CardHeader className="p-0">
              <CardTitle>Welcome back</CardTitle>
              <CardDescription>
                Use the email and password you registered with.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0 pt-5">
              <AuthForm mode="signin" />
            </CardContent>
          </Card>

          <p className="text-muted-foreground border-border-subtle border-t pt-4 text-center text-[11px]">
            <Link href="/designer" className="hover:text-foreground underline">
              Continue without an account
            </Link>{" "}
            &middot; projects stay in this browser
          </p>
        </div>
      </div>
    </main>
  );
}
