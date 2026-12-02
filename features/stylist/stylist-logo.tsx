"use client";

import { useState } from "react";
import Image from "next/image";
import { STYLIST_LOGO_SRC } from "@/lib/stylist/brand";

type StylistLogoProps = {
  className?: string;
  fallbackClassName?: string;
  priority?: boolean;
};

export default function StylistLogo({
  className = "h-9 w-auto object-contain",
  fallbackClassName = "text-[#D4FF33]",
  priority = false,
}: StylistLogoProps) {
  const [imageFailed, setImageFailed] = useState(false);

  if (imageFailed) {
    return (
      <span
        role="img"
        aria-label="Stylist"
        className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap text-[11px] font-black tracking-[0.16em] ${fallbackClassName} ${className}`}
      >
        STYLIST
      </span>
    );
  }

  return (
    <Image
      src={STYLIST_LOGO_SRC}
      alt="Stylist"
      width={220}
      height={98}
      priority={priority}
      onError={() => setImageFailed(true)}
      className={className}
    />
  );
}
