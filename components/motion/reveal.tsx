"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import { DUR, EASE_OUT } from "./ease";

type Tag = "div" | "section" | "li" | "ol" | "ul" | "h2" | "p" | "span";

const item = (reduce: boolean | null, y: number): Variants => ({
  hidden: reduce ? { opacity: 0 } : { opacity: 0, y, filter: "blur(6px)" },
  shown: reduce ? { opacity: 1, transition: { duration: 0.2 } } : { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: DUR.base, ease: EASE_OUT } },
});

/**
 * Fades and rises its content once, when it scrolls into view.
 * The hidden state is only applied by JS (a <noscript> rule in the layout overrides [data-reveal]),
 * so the content is still there without JS.
 */
export function Reveal({
  as = "div",
  children,
  className,
  delay = 0,
  y = 24,
  amount = 0.25,
}: {
  as?: Tag;
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  amount?: number;
}) {
  const reduce = useReducedMotion();
  const M = motion[as] as typeof motion.div;
  const v = item(reduce, y);
  return (
    <M
      data-reveal=""
      className={className}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, amount }}
      variants={{ hidden: v.hidden, shown: { ...v.shown, transition: { ...(v.shown as { transition: object }).transition, delay } } }}
    >
      {children}
    </M>
  );
}

/** A list or grid whose children (RevealItem) come in one after another when it scrolls into view. */
export function RevealGroup({
  as = "div",
  children,
  className,
  stagger = 0.07,
  amount = 0.15,
}: {
  as?: Tag;
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  amount?: number;
}) {
  const M = motion[as] as typeof motion.div;
  return (
    <M
      className={className}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, amount }}
      variants={{ hidden: {}, shown: { transition: { staggerChildren: stagger } } }}
    >
      {children}
    </M>
  );
}

export function RevealItem({ as = "div", children, className, y = 28 }: { as?: Tag; children: React.ReactNode; className?: string; y?: number }) {
  const reduce = useReducedMotion();
  const M = motion[as] as typeof motion.div;
  return (
    <M data-reveal="" className={className} variants={item(reduce, y)}>
      {children}
    </M>
  );
}
