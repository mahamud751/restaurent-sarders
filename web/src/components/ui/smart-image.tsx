"use client";

import Image from "next/image";
import { useState } from "react";
import { UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";

/** Image from the API (Unsplash / uploads / arbitrary URLs) with a graceful fallback. */
export function SmartImage({
  src,
  alt,
  className,
  sizes = "(max-width: 768px) 50vw, 25vw",
  priority,
  fallbackClassName,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  fallbackClassName?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src) {
    return (
      <div className={cn("flex h-full w-full items-center justify-center bg-gradient-to-br from-orange-100 to-amber-50 text-primary/60 dark:from-orange-500/10 dark:to-amber-500/5", fallbackClassName)}>
        <UtensilsCrossed className="h-1/4 max-h-10 w-1/4 max-w-10" />
      </div>
    );
  }
  const optimizable = src.startsWith("https://images.unsplash.com/");
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      preload={priority}
      unoptimized={!optimizable}
      onError={() => setFailed(src)}
      className={cn("object-cover", className)}
    />
  );
}
