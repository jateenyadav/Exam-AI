"use client";

import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/** A chunky XP bar that fills with a spring, with a shine running over it. */
export function XpBar({ pct, from = 0, className, label }: { pct: number; from?: number; className?: string; label: string }) {
  const reduce = useReducedMotion();
  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamp(pct))}
      className={cn("clay-well relative h-5 overflow-hidden rounded-full p-[3px]", className)}
    >
      <motion.div
        className="xp-shine h-full rounded-full bg-[linear-gradient(90deg,hsl(var(--pink)),hsl(var(--amber))_55%,hsl(var(--lemon)))] shadow-[inset_0_2px_0_hsl(0_0%_100%/0.5),0_2px_6px_-2px_hsl(var(--amber)/0.6)]"
        initial={{ width: `${Math.max(4, clamp(from))}%` }}
        animate={{ width: `${Math.max(4, clamp(pct))}%` }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 60, damping: 16, delay: 0.25 }}
      />
    </div>
  );
}
