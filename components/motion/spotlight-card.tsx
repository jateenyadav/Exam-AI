"use client";

import { useRef } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { cn } from "@/lib/utils";
import { coarsePointer } from "./ease";

/**
 * A clay card with a soft light that follows the cursor and a small 3D tilt (max `tilt` degrees).
 * It also lifts on hover and squashes on press, replacing the CSS `.lift` (both would fight over transform).
 * Off on touch screens and under reduced motion: the card is then a plain clay surface.
 */
export function SpotlightCard({
  children,
  className,
  tilt = 5,
  as = "div",
}: {
  children: React.ReactNode;
  className?: string;
  tilt?: number;
  as?: "div" | "li" | "article";
}) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const sx = useSpring(px, { stiffness: 180, damping: 20 });
  const sy = useSpring(py, { stiffness: 180, damping: 20 });
  const rotateY = useTransform(sx, [0, 1], [-tilt, tilt]);
  const rotateX = useTransform(sy, [0, 1], [tilt, -tilt]);
  const M = motion[as] as typeof motion.div;

  const onMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reduce || e.pointerType !== "mouse" || coarsePointer()) return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    px.set(x);
    py.set(y);
  };
  const onLeave = () => {
    px.set(0.5);
    py.set(0.5);
  };

  return (
    <M
      ref={ref as React.Ref<HTMLDivElement>}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={reduce ? undefined : { rotateX, rotateY, transformPerspective: 900 }}
      whileHover={reduce ? undefined : { y: -3 }}
      whileTap={reduce ? undefined : { y: 2, scale: 0.99 }}
      transition={{ type: "spring", stiffness: 380, damping: 22 }}
      className={cn("clay spotlight relative transition-shadow duration-300 hover:shadow-lift", className)}
    >
      {children}
    </M>
  );
}
