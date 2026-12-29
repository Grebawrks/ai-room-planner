import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";

import { SiteFooter } from "@/components/site-footer";
import { SiteFooterGate } from "@/components/site-footer-gate";
import { SiteHeader } from "@/components/site-header";
import { cn } from "@/lib/utils";

import "./globals.css";

/**
 * Three typefaces, each with one job.
 *
 * - **Cormorant Garamond** carries editorial headings: high contrast, generous
 *   apertures, the register of an architecture monograph.
 * - **Plus Jakarta Sans** carries UI text and controls: geometric but warm, and
 *   legible at the 10–13px sizes this app uses for metadata.
 * - **JetBrains Mono** carries tabular figures (m², dimensions, hex codes), where
 *   a proportional face makes columns drift.
 *
 * Every loader declares an explicit `fallback` chain, so a build with no network
 * still renders a coherent serif/sans/mono hierarchy instead of dropping to the
 * browser default.
 */
const editorial = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-editorial-family",
  display: "swap",
  fallback: ["Georgia", "Times New Roman", "serif"],
});

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans-family",
  display: "swap",
  fallback: ["system-ui", "Segoe UI", "Helvetica Neue", "Arial", "sans-serif"],
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono-family",
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
});

export const metadata: Metadata = {
  title: {
    default: "AI Room Planner — architectural interior studio",
    template: "%s | AI Room Planner",
  },
  description:
    "Redesign a real room without changing its architecture. Structure-locked AI rendering with seven interior styles and real spatial checks.",
  applicationName: "AI Room Planner",
};

export const viewport: Viewport = {
  // The app is light-only by design: a warm alabaster gallery has no dark twin.
  themeColor: "#FAF8F5",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={cn(editorial.variable, sans.variable, mono.variable, "h-full")}
    >
      <body className="flex min-h-full flex-col antialiased">
        <SiteHeader />
        <div className="flex-1">{children}</div>
        {/* The Studio is a viewport-height split screen and carries its own
            one-line signature instead of this colophon footer. */}
        <SiteFooterGate>
          <SiteFooter />
        </SiteFooterGate>
      </body>
    </html>
  );
}
