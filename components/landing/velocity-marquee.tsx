"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { syllabusData } from "@/lib/syllabus";

const EXAMS = ["JEE Main", "JEE Advanced", "CBSE Class 12", "CBSE Class 11", "Quick 10", "Full mock"];
const CHAPTERS = (["physics", "chemistry", "mathematics"] as const).flatMap((s) =>
  (syllabusData.jee_mains.subjects[s]?.chapters ?? []).slice(0, 7).map((c) => c.name),
);

/**
 * Two endless bands, exams above and real chapter names below, running in opposite directions. Scrolling
 * speeds them up and leans them into the direction of travel. Paused off screen, by the button, or under
 * reduced motion.
 */
export function VelocityMarquee() {
  const root = useRef<HTMLElement>(null);
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      return;
    }
    if (paused) return;
    let raf = 0;
    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    if (root.current) io.observe(root.current);
    const x = [0, -0.5];
    let lastY = window.scrollY;
    let skew = 0;
    let boost = 0;
    let prev = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(48, now - prev);
      prev = now;
      const y = window.scrollY;
      const v = y - lastY;
      lastY = y;
      if (!visible) return;
      skew += (Math.max(-12, Math.min(12, v * 0.35)) - skew) * 0.12;
      boost += (Math.min(6, Math.abs(v) * 0.08) - boost) * 0.08;
      const dir = v < -0.5 ? -1 : 1;
      rows.current.forEach((row, i) => {
        if (!row) return;
        const sign = i === 0 ? -1 : 1;
        x[i] += sign * dir * (0.0045 + boost * 0.004) * (dt / 16);
        if (x[i] <= -0.5) x[i] += 0.5;
        if (x[i] > 0) x[i] -= 0.5;
        row.style.transform = `translate3d(${x[i] * 100}%,0,0) skewX(${-skew}deg)`;
      });
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [paused]);

  const band = (items: string[], i: number, big: boolean) => (
    <div className="marquee overflow-hidden">
      <div
        ref={(el) => {
          rows.current[i] = el;
        }}
        className="flex w-max will-change-transform"
        style={{ transform: i === 1 ? "translate3d(-50%,0,0)" : undefined }}
      >
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy === 1} className="flex shrink-0 items-center">
            {items.map((t) => (
              <li key={t} className="flex items-center">
                <span
                  className={
                    big
                      ? "whitespace-nowrap px-6 text-[clamp(3rem,9vw,8.5rem)] font-semibold leading-[1.05] tracking-[-0.05em] sm:px-10"
                      : "whitespace-nowrap px-5 font-serif-i text-[clamp(1.6rem,3.6vw,3.2rem)] leading-tight text-muted-foreground"
                  }
                >
                  {t}
                </span>
                <span aria-hidden className={big ? "omr-dot h-[0.5em] w-[0.5em] text-[clamp(3rem,9vw,8.5rem)]" : "h-1.5 w-1.5 rounded-full bg-[hsl(var(--pen))]"} />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );

  return (
    <section ref={root} aria-label="Exams and chapters" className="relative overflow-hidden border-y border-border/70 py-10 sm:py-14">
      {band(EXAMS, 0, true)}
      <div className="mt-3 sm:mt-5">{band(CHAPTERS, 1, false)}</div>
      {!still && (
        <button
          type="button"
          onClick={() => setPaused((v) => !v)}
          aria-label={paused ? "Play the moving bands" : "Pause the moving bands"}
          className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card/80 text-muted-foreground backdrop-blur transition-colors hover:text-foreground sm:right-6"
        >
          {paused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
        </button>
      )}
    </section>
  );
}
