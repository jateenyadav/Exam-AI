"use client";

import { useEffect, useRef, useState } from "react";

/**
 * True once the element has been on screen. Put the result on `data-seen` and the dashboard CSS plays its
 * entrance once. Reduced motion (and browsers without IntersectionObserver) count as seen straight away.
 */
export function useSeen<T extends HTMLElement>(amount = 0.2) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: amount },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [amount]);
  return [ref, seen] as const;
}
