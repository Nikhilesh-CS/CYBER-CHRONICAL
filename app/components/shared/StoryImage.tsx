"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { reviewedHttpsUrl } from "../../../lib/urls";

export type ImageVariant = "lead" | "feature" | "standard" | "compact" | "alert";

export function StoryImage({
  src,
  alt,
  variant = "standard",
  onFallback,
}: {
  src?: string | null;
  alt: string;
  variant?: ImageVariant;
  intelligenceType?: string;
  domain?: string;
  onFallback?: () => void;
}) {
  const [error, setError] = useState(false);

  let aspectClass = "aspect-16-9";
  if (variant === "lead") aspectClass = "aspect-21-9";
  if (variant === "feature") aspectClass = "aspect-16-10";

  const imageUrl = reviewedHttpsUrl(src)?.href;
  if (!imageUrl || error) {
    return null;
  }

  const loadingStr = variant === "lead" ? "eager" : "lazy";

  return (
    <div className={`news-image-wrap ${aspectClass}`}>
      <motion.img
        src={imageUrl}
        alt={alt}
        loading={loadingStr}
        initial={{ opacity: 0, scale: 1.01 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
        onError={() => {
          setError(true);
          onFallback?.();
        }}
      />
    </div>
  );
}
