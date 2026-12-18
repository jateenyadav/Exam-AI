"use client";

import { useEffect, useRef, useState } from "react";

/**
 * First-visit preloader: a count to 100 while the fonts load and five answer bubbles fill, then the panel lifts
 * away like a curtain and the headline rises. Once per tab session; skipped under reduced motion.
 * Adds `ea-ready` to <html>, which starts the hero entrance (landing.css).
 */
export function Preloader() {
  const [gone, setGone] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const fonts = document.fonts?.ready ?? Promise.resolve();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || root.classList.contains("ea-nopre") || !panel.current) {
      fonts.then(() => root.classList.add("ea-ready"));
      setGone(true);
      return;
    }
    let raf = 0;
    const timers: number[] = [];
    const start = performance.now();
    const DUR = 1150;
    let done = false;
    // performance.now(), not the rAF timestamp: on a busy thread the frame time can predate `start`.
    const step = () => {
      const t = Math.max(0, Math.min(1, (performance.now() - start) / DUR));
      const n = done ? 100 : Math.round((1 - Math.pow(1 - t, 3)) * 96);
      if (count.current) count.current.textContent = String(n).padStart(2, "0");
      panel.current?.style.setProperty("--p", String(n / 100));
      if (!done) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    // The exit runs on timers, not frames, so a busy main thread can't hold the page hostage.
    const fontsOrTimeout = Promise.race([fonts, new Promise((r) => setTimeout(r, 2200))]);
    const minTime = new Promise((r) => setTimeout(r, DUR));
    Promise.all([fontsOrTimeout, minTime]).then(() => {
      done = true;
      step();
      timers.push(
        window.setTimeout(() => {
          panel.current?.classList.add("is-out");
          root.classList.add("ea-ready");
          try {
            sessionStorage.setItem("ea-pre", "1");
          } catch {}
        }, 180),
        window.setTimeout(() => setGone(true), 1250),
      );
    });
    return () => {
      done = true;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    };
  }, []);

  if (gone) return null;
  return (
    <div ref={panel} className="preloader" aria-hidden>
      <div className="flex items-center gap-2.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="pre-bubble" style={{ ["--b" as string]: i }} />
        ))}
      </div>
      <div className="flex w-full items-end justify-between gap-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/55">
          Setting your paper
          <br />
          CBSE · JEE Main · JEE Advanced
        </p>
        <span ref={count} className="pre-count tabular font-mono">
          00
        </span>
      </div>
      <div className="pre-bar" />
    </div>
  );
}
