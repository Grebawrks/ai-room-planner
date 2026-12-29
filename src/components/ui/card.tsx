import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * Card surfaces.
 *
 * Three elevations are enough for the studio: a flat panel, a raised panel and
 * a borderless inset. Everything uses the hairline white border rather than a
 * shadow, because shadows are invisible on near-black backgrounds.
 */

export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "border-border-subtle bg-surface rounded-xl border",
        "backdrop-blur-[2px]",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-1 p-5 pb-0", className)} {...props} />;
}

export function CardTitle({ className, ...props }: ComponentProps<"h2">) {
  return (
    <h2 className={cn("text-base font-semibold tracking-tight", className)} {...props} />
  );
}

export function CardDescription({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-muted-foreground text-sm", className)} {...props} />;
}

export function CardContent({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("p-5", className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "border-border-subtle flex items-center gap-3 border-t p-5",
        className,
      )}
      {...props}
    />
  );
}

/** Small uppercase label used above groups of controls. */
export function SectionLabel({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "text-muted-foreground text-[11px] font-semibold tracking-[0.14em] uppercase",
        className,
      )}
      {...props}
    />
  );
}
