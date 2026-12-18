"use client";

import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";

/** A thin candy bar along the top edge that fills as the page scrolls (the page's one scroll-linked element). */
export function ScrollProgress() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 26, mass: 0.3 });
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-1 origin-left bg-[linear-gradient(90deg,hsl(var(--pink)),hsl(var(--amber))_40%,hsl(var(--lemon))_70%,hsl(var(--sky)))]"
      style={{ scaleX: reduce ? scrollYProgress : scaleX }}
    />
  );
}
