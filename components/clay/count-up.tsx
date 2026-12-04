"use client";

import { useEffect, useRef, useState } from "react";

/** Counts from `from` to `to` once when shown. Under reduced motion it shows the end value at once. */
export function CountUp({ to, from = 0, duration = 1100, decimals = 0, suffix = "", delay = 0 }: { to: number; from?: number; duration?: number; decimals?: number; suffix?: string; delay?: number }) {
  const [value, setValue] = useState(from);
  const raf = useRef(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(to);
      return;
    }
    let start = 0;
    const timer = setTimeout(() => {
      const tick = (now: number) => {
        if (!start) start = now;
        const k = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - k, 4);
        setValue(from + (to - from) * eased);
        if (k < 1) raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf.current);
    };
  }, [to, from, duration, delay]);
  return (
    <span className="tabular-nums">
      {value.toFixed(decimals)}
      {suffix}
    </span>
  );
}
