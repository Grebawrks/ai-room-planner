import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * Card surfaces.
 *
 * On an alabaster canvas a white card reads as a mounted print: the hairline
 * border defines the edge, and the shadow is only just enough to lift the card
 * off the paper. Heavy drop shadows would look like a dashboard, not a gallery.
 */

export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "border-border-subtle bg-surface rounded-xl border",
        "shadow-[0_1px_2px_rgb(24_23_21/0.04)]",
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
    <h2
      className={cn("font-editorial text-lg leading-snug font-medium tracking-tight", className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      className={cn("text-muted-foreground text-[13px] leading-relaxed", className)}
      {...props}
    />
  );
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
        "text-muted-foreground text-[10px] font-semibold tracking-[0.16em] uppercase",
        className,
      )}
      {...props}
    />
  );
}
