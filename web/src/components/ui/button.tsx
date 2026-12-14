import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "success" | "soft";
type Size = "xs" | "sm" | "md" | "lg" | "xl" | "icon" | "icon-sm";

const variants: Record<Variant, string> = {
  primary: "bg-brand-gradient text-white shadow-glow hover:brightness-105 hover:shadow-[0_14px_34px_-10px_rgba(249,115,22,.7)]",
  secondary: "bg-surface-2 text-text hover:bg-border/70",
  outline: "border border-border bg-surface text-text hover:bg-surface-2",
  ghost: "text-text hover:bg-surface-2",
  danger: "bg-danger text-white hover:bg-red-600 shadow-[0_10px_30px_-12px_rgba(239,68,68,.6)]",
  success: "bg-success text-white hover:bg-emerald-600 shadow-[0_10px_30px_-12px_rgba(16,185,129,.6)]",
  soft: "bg-primary-soft text-primary hover:bg-primary/15",
};

const sizes: Record<Size, string> = {
  xs: "h-7 px-2.5 text-xs gap-1 rounded-lg",
  sm: "h-9 px-3 text-sm gap-1.5 rounded-[10px]",
  md: "h-10 px-4 text-sm gap-2 rounded-[10px]",
  lg: "h-12 px-5 text-base gap-2 rounded-xl",
  xl: "h-14 px-6 text-base gap-2.5 rounded-2xl",
  icon: "h-10 w-10 rounded-[10px]",
  "icon-sm": "h-8 w-8 rounded-lg",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", loading, disabled, children, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center font-semibold whitespace-nowrap",
        "transition-[transform,background-color,box-shadow,filter,color] duration-150 ease-[cubic-bezier(.22,1,.36,1)]",
        "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});
