"use client";

import { useEffect, useRef, useState } from "react";
import { badgesFor } from "@/lib/progress";

const RANKS = ["Fresher", "Warming up", "Locked in", "Grinder", "Topper energy", "Exam boss"];
const BADGES = badgesFor([]);

/** A reel of digits that rolls to `value` when the section arrives (the odometer). */
function Odometer({ value, on }: { value: string; on: boolean }) {
  return (
    <span className="inline-flex" aria-hidden>
      {Array.from(value).map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} className="odo-col">
            <span className="odo-reel" style={{ transform: `translateY(${on ? -Number(ch) * 10 : 0}%)`, ["--delay" as string]: `${i * 120}ms` }}>
              {Array.from({ length: 10 }, (_, d) => (
                <span key={d} className="block h-[1em]">
                  {d}
                </span>
              ))}
            </span>
          </span>
        ) : (
          <span key={i}>{ch}</span>
        ),
      )}
    </span>
  );
}

/** XP, ranks and badges, led by one huge rolling number. */
export function Progression() {
  const root = useRef<HTMLElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setOn(true);
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setOn(true), { threshold: 0.35 });
    if (root.current) io.observe(root.current);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={root} aria-labelledby="xp-title" className="relative mx-auto max-w-[1320px] px-5 py-28 sm:px-8 sm:py-36">
      <p className="eyebrow">05 · Progress</p>
      <div className="mt-8 grid gap-14 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
        <div>
          <p className="font-display text-[clamp(6rem,22vw,19rem)] font-semibold leading-[0.82] tracking-[-0.07em]" aria-label="158 XP">
            <span className="text-primary">+</span>
            <Odometer value="158" on={on} />
            <span className="ml-2 align-top font-mono text-[0.16em] font-medium tracking-normal text-muted-foreground">XP</span>
          </p>
          <h2 id="xp-title" className="mt-8 max-w-xl text-[clamp(1.6rem,2.8vw,2.4rem)] font-semibold leading-tight tracking-[-0.035em]">
            A 72% paper earns 158 XP: <span className="font-serif-i font-normal text-muted-foreground">50 for finishing, 108 for the score.</span>
          </h2>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
            XP fills your level. Levels move you up the ranks. Practise on days in a row and the streak counts them.
          </p>
        </div>

        <ol className="relative space-y-0 border-l border-border pl-6">
          {RANKS.map((r, i) => (
            <li key={r} className="group relative py-2.5">
              <span
                aria-hidden
                className="absolute -left-[29px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border border-border bg-background transition-colors duration-500"
                style={{ backgroundColor: on ? `hsl(var(--primary) / ${0.25 + i * 0.15})` : undefined, transitionDelay: `${600 + i * 120}ms` }}
              />
              <span className="flex items-baseline justify-between gap-4">
                <span className={`text-[clamp(1.3rem,2.2vw,1.9rem)] font-semibold tracking-[-0.03em] ${i === RANKS.length - 1 ? "font-serif-i font-normal text-primary" : ""}`}>{r}</span>
                <span className="font-mono text-[11px] text-muted-foreground">Rank {i + 1}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-20">
        <p className="mb-5 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Nine badges to earn</p>
        <ul className="flex flex-wrap gap-2.5">
          {BADGES.map((b, i) => (
            <li
              key={b.key}
              title={b.how}
              className="stamp rounded-full border border-border px-4 py-2 text-sm transition-[transform,background-color,color,border-color] duration-300 hover:-rotate-2 hover:border-transparent hover:bg-[hsl(var(--marker))] hover:text-[hsl(var(--ink))]"
              style={{ transitionDelay: "0ms", animationDelay: `${i * 60}ms` }}
            >
              {b.name}
              <span className="sr-only">: {b.how}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
