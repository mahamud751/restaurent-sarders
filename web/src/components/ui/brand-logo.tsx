"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  src?: string | null;
  alt?: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps["size"]>, string> = {
  sm: "h-8 w-8 rounded-lg",
  md: "h-9 w-9 rounded-xl",
  lg: "h-11 w-11 rounded-2xl",
  xl: "h-14 w-14 rounded-2xl",
};

export function BrandLogo({ src, alt = "Sarder's Kitchen", size = "md", className }: BrandLogoProps) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = !failed && src ? src : "/logo.png";

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-[#FFFBF0] shadow-glow ring-1 ring-black/10 dark:ring-white/15",
        SIZE_CLASSES[size],
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={resolvedSrc}
        alt={alt}
        onError={() => {
          if (!failed && src) setFailed(true);
        }}
        className="h-full w-full object-cover"
      />
    </span>
  );
}
