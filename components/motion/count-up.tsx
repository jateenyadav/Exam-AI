"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Counts from `from` to `to` once, when it scrolls into view; later changes of `to` count from the current value.
 * Server HTML (and reduced motion) shows the real end value, so the number is never missing.
 */
export function CountUp({ to, from = 0, duration = 1100, decimals = 0, suffix = "", delay = 0 }: { to: number; from?: number; duration?: number; decimals?: number; suffix?: string; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const [value, setValue] = useState(to);
  const current = useRef(to);
  const [armed, setArmed] = useState(false);
  const raf = useRef(0);

  const set = (v: number) => {
    current.current = v;
    setValue(v);
  };

  // Before the first paint, drop to the start value; it counts up once the number is on screen.
  useIsoLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    set(from);
    setArmed(true);
    // Mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!armed) {
      set(to);
      return;
    }
    if (!inView) return;
    const start0 = current.current;
    let start = 0;
    const timer = setTimeout(() => {
      const tick = (now: number) => {
        if (!start) start = now;
        const k = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - k, 4);
        set(start0 + (to - start0) * eased);
        if (k < 1) raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf.current);
    };
  }, [to, duration, delay, inView, armed]);

  return (
    <span ref={ref} className="tabular-nums">
      {value.toFixed(decimals)}
      {suffix}
    </span>
  );
}
