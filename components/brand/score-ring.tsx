"use client";

import { useEffect, useState } from "react";
import { scoreBand } from "@/lib/score-band";
import { cn } from "@/lib/utils";

/** A ring filled to `value` percent, coloured by score band, with the number in the middle. */
export function ScoreRing({
  value,
  size = 140,
  stroke = 12,
  label,
  sublabel,
  color,
  className,
}: {
  value: number;
  size?: number;
  stroke?: number;
  /** Text in the middle (defaults to the rounded percentage). */
  label?: React.ReactNode;
  sublabel?: React.ReactNode;
  /** Override the band colour (CSS colour). */
  color?: string;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  // Start empty and fill on mount, so the ring sweeps round.
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(pct));
    return () => cancelAnimationFrame(id);
  }, [pct]);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--foreground) / 0.1)" strokeWidth={Math.max(1, stroke / 3)} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color ?? scoreBand(pct).stroke}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (shown / 100) * c}
          style={{ transition: "stroke-dashoffset 1600ms cubic-bezier(.22,1,.36,1)", filter: `drop-shadow(0 0 6px ${color ?? scoreBand(pct).stroke})` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-display font-extrabold leading-none tabular-nums">{label ?? `${Math.round(pct)}%`}</span>
        {sublabel && <span className="mt-1 text-xs text-muted-foreground">{sublabel}</span>}
      </div>
    </div>
  );
}
