"use client";

import Image from "next/image";
import { canOptimizeImage } from "@/lib/config";
import { useState } from "react";
import { cn } from "@/lib/cn";

const FALLBACK = "/image/no_image.png";

/**
 * Product photos have transparent backgrounds, so they sit on a light "plate" (drafting film with a faint grid),
 * like a part laid out on a bench sheet.
 */
export function ProductImage({
  src,
  alt,
  sizes,
  className,
  priority,
  soldOut,
}: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
  soldOut?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  // Only local paths and explicitly allowed hosts use the optimizer; any other URL is shown as-is.
  const unoptimized = !canOptimizeImage(src);
  return (
    <div className={cn("on-film bg-grid relative aspect-square overflow-hidden bg-film", className)}>
      <Image
        src={failed || !src ? FALLBACK : src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        unoptimized={unoptimized}
        onError={() => setFailed(true)}
        className={cn("object-contain p-[8%] mix-blend-multiply transition-opacity", soldOut && "opacity-40 grayscale")}
      />
    </div>
  );
}
