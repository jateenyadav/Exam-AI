"use client";

import { useRef } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { cn } from "@/lib/utils";
import { coarsePointer } from "./ease";

/** Pulls its child a few pixels toward the cursor (the primary CTA). Off on touch and under reduced motion. */
export function Magnetic({ children, className, strength = 0.25, max = 10 }: { children: React.ReactNode; className?: string; strength?: number; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 15, mass: 0.4 });
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 15, mass: 0.4 });
  const clamp = (n: number) => Math.max(-max, Math.min(max, n));

  return (
    <motion.div
      ref={ref}
      className={cn("inline-block", className)}
      // Always bound (server and client must match); the handlers never move it under reduced motion.
      style={{ x, y }}
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== "mouse" || coarsePointer() || !ref.current) return;
        const r = ref.current.getBoundingClientRect();
        x.set(clamp((e.clientX - (r.left + r.width / 2)) * strength));
        y.set(clamp((e.clientY - (r.top + r.height / 2)) * strength));
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}
