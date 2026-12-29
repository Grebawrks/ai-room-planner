import Link from "next/link";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "accent";
type ButtonSize = "sm" | "md" | "lg";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-all duration-150 disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2";

/**
 * Button recipes for the light gallery theme.
 *
 * On alabaster, elevation comes from a hairline border plus an almost invisible
 * shadow, not from a glow. The bronze fill is the only saturated surface in the
 * app, so it is reserved for the one action each screen wants you to take.
 */
const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-primary-foreground hover:bg-[#966E47] active:bg-[#87633F] shadow-[0_1px_2px_rgb(24_23_21/0.12)]",
  accent:
    "bg-accent-soft text-primary border border-primary/25 hover:bg-primary/15 hover:border-primary/40",
  // White card on alabaster: the border does the separating, not a shadow.
  secondary:
    "border border-border-strong bg-surface text-foreground hover:bg-surface-muted hover:border-[#C4BBA9] shadow-[0_1px_2px_rgb(24_23_21/0.04)]",
  ghost: "text-muted-foreground hover:bg-[#EFEBE3] hover:text-foreground",
  danger:
    "border border-danger/30 bg-danger/8 text-danger hover:bg-danger/15 hover:border-danger/50",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-sm",
};

/** Shared class recipe so `<Link>` and `<button>` look identical. */
export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}

interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button type={type} className={buttonClasses(variant, size, className)} {...props} />
  );
}

interface ButtonLinkProps extends ComponentProps<typeof Link> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}
