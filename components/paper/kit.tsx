"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { LogoMark, Wordmark } from "@/components/brand/site-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { InstallButton } from "@/components/pwa/pwa";
import { TransitionLink } from "@/components/motion/transition-link";

/** Page width shared by the app pages, the same as the dashboard. */
export const WRAP = "mx-auto w-full max-w-[1280px] px-5 sm:px-8";

/** Small mono label above a heading, with an optional section number in pen blue. */
export function Eyebrow({ n, children, className }: { n?: string; children: React.ReactNode; className?: string }) {
  return (
    <p className={cn("font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground", className)}>
      {n && <span className="mr-2 text-primary">{n}</span>}
      {children}
    </p>
  );
}

/** Top bar for the app pages: logo home on the left, page actions and the theme switch on the right. */
export function AppBar({
  children,
  sticky = true,
  className,
  wordmark = "sm",
}: {
  children?: React.ReactNode;
  sticky?: boolean;
  className?: string;
  /** When the word mark shows: always, or from 380px up when the bar holds several actions. */
  wordmark?: "always" | "sm";
}) {
  return (
    <header
      className={cn(
        "z-40 border-b pp-hair bg-background/75 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60",
        sticky && "sticky top-0",
        className,
      )}
    >
      <div className={cn(WRAP, "flex h-16 items-center justify-between gap-2")}>
        <TransitionLink
          href="/"
          aria-label="ExamAce home"
          className="group flex min-h-10 min-w-10 shrink-0 items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <LogoMark />
          <Wordmark className={cn(wordmark === "sm" && "hidden min-[380px]:inline")} />
        </TransitionLink>
        <nav className="flex min-w-0 items-center gap-1 sm:gap-1.5">
          {children}
          <InstallButton />
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));

/**
 * A pen line with a tick every 10% that inks from `from` to `pct` after mount. Replaces the old XP bar.
 * `thin` drops the ticks and the nib, for the exam's answered line.
 */
export function InkProgress({
  pct,
  from = 0,
  label,
  thin,
  className,
}: {
  pct: number;
  from?: number;
  label: string;
  thin?: boolean;
  className?: string;
}) {
  const [shown, setShown] = useState(clamp(from));
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(clamp(pct))));
    return () => cancelAnimationFrame(id);
  }, [pct]);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamp(pct))}
      data-thin={thin ? "true" : undefined}
      className={cn("ink-track w-full", className)}
      style={{ ["--w" as string]: Math.max(thin ? 0 : 0.015, shown / 100) }}
    >
      <i />
      <b />
    </div>
  );
}

/**
 * Full-screen wait while a paper is built, handed in or marked. A ring fills with `pct` (spins when `pct`
 * is null) and ten answer bubbles shade in, one per 10%. The results page opens on a score ring in the
 * same place, so marking flows straight into the score.
 */
export function InkLoader({
  eyebrow,
  title,
  message,
  pct,
  label,
}: {
  eyebrow: string;
  title: React.ReactNode;
  message: string;
  pct: number | null;
  label: string;
}) {
  const size = 208;
  const stroke = 3;
  const r = (size - stroke * 2) / 2;
  const c = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(pct ?? 0));
    return () => cancelAnimationFrame(id);
  }, [pct]);
  const value = pct === null ? null : clamp(shown);
  const filled = pct === null ? 0 : Math.floor(clamp(pct) / 10);
  return (
    <div className="pp-band flex min-h-[100svh] items-center justify-center px-5 py-16">
      <div className="pp-rise flex w-full max-w-md flex-col items-center text-center" aria-live="polite">
        <Eyebrow>{eyebrow}</Eyebrow>
        <div className="relative mt-8" style={{ width: size, height: size }}>
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="ld-ring -rotate-90"
            data-spin={pct === null ? "true" : undefined}
            aria-hidden
          >
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--foreground) / 0.1)" strokeWidth={1} />
            <circle
              className="ld-arc"
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke="hsl(var(--primary))"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={value === null ? c * 0.75 : c - (value / 100) * c}
              style={{ filter: "drop-shadow(0 0 8px hsl(var(--glow) / 0.8))" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {pct === null ? (
              <span className="font-serif-i text-5xl leading-none">…</span>
            ) : (
              <span className="font-display text-6xl font-semibold tabular-nums tracking-[-0.05em]">
                {Math.round(clamp(pct))}
                <span className="text-2xl text-muted-foreground">%</span>
              </span>
            )}
          </div>
        </div>
        <h1 className="mt-8 text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{title}</h1>
        <p className="mt-3 min-h-[1.5rem] text-sm text-muted-foreground">{message}</p>
        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct === null ? undefined : Math.round(clamp(pct))}
          className="mt-8 grid w-full max-w-[19rem] grid-cols-10 gap-2"
        >
          {Array.from({ length: 10 }, (_, i) => (
            <span key={i} className="ld-bub" data-on={i < filled ? "true" : undefined} data-next={i === filled && pct !== null ? "true" : undefined} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Red-pen ellipse drawn round its children (marks on a paper, a score). */
export function PenRing({ children, d = 0, className }: { children: React.ReactNode; d?: number; className?: string }) {
  return (
    <span className={cn("relative inline-block px-4 py-1", className)}>
      {children}
      <svg
        className="pen-draw pointer-events-none absolute -inset-x-3 -inset-y-3 h-[calc(100%+1.5rem)] w-[calc(100%+1.5rem)]"
        viewBox="0 0 120 60"
        preserveAspectRatio="none"
        aria-hidden
        style={{ ["--d" as string]: d }}
      >
        <path
          d="M98,10 C80,2 30,2 12,14 C-2,26 6,50 40,55 C70,59 112,52 116,32 C119,18 104,8 84,6"
          pathLength={1}
          fill="none"
          stroke="hsl(var(--pen))"
          strokeWidth="2.5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}

export type MarkKind = "right" | "part" | "wrong" | "blank";

/** A teacher's red-pen mark: a tick, a half tick, a cross or a dash. Draws itself when its parent is seen. */
export function PenMark({ kind, d = 0, className }: { kind: MarkKind; d?: number; className?: string }) {
  const paths: Record<MarkKind, string[]> = {
    right: ["M6,26 C10,30 14,36 17,40 C24,26 32,14 42,6"],
    part: ["M6,26 C10,30 14,36 17,40 C24,26 32,14 42,6", "M24,30 L36,18"],
    wrong: ["M8,8 C18,18 28,28 40,40", "M40,8 C30,18 20,28 8,40"],
    blank: ["M8,24 C18,23 30,25 40,24"],
  };
  return (
    <svg viewBox="0 0 48 48" className={cn("pen-draw h-10 w-10", className)} style={{ ["--d" as string]: d }} aria-hidden>
      {paths[kind].map((p, i) => (
        <path
          key={i}
          d={p}
          pathLength={1}
          fill="none"
          stroke="hsl(var(--pen))"
          strokeWidth={kind === "blank" ? 3 : 3.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={kind === "blank" ? 0.6 : 1}
        />
      ))}
    </svg>
  );
}
