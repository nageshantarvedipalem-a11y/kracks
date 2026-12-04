import { clsx } from "clsx";
import type { ButtonHTMLAttributes } from "react";

export function Button({ className, variant = "primary", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "accent" }) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition disabled:opacity-50",
        variant === "primary" && "bg-primary text-[var(--primary-foreground)] hover:opacity-90",
        variant === "accent" && "bg-accent text-[var(--accent-foreground)]",
        variant === "ghost" && "border border-border bg-transparent hover:bg-muted",
        className,
      )}
      {...props}
    />
  );
}
