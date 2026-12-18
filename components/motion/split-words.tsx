"use client";

import { motion, useReducedMotion } from "framer-motion";
import { EASE_OUT } from "./ease";

type Part = string | { text: string; className?: string; highlight?: boolean };

/**
 * A headline that comes in word by word (blur + rise, 55 ms apart).
 * A part with `highlight` gets the Clay Quest marker stroke, swept in after its words land.
 * Screen readers get the sentence once, from aria-label.
 */
export function SplitWords({
  parts,
  className,
  delay = 0,
  stagger = 0.055,
  as = "h1",
}: {
  parts: Part[];
  className?: string;
  delay?: number;
  stagger?: number;
  as?: "h1" | "h2" | "p";
}) {
  const reduce = useReducedMotion();
  const Tag = as;
  const norm = parts.map((p) => (typeof p === "string" ? { text: p } : p));
  const label = norm.map((p) => p.text).join("");
  let i = 0;

  const word = (w: string, key: string) => {
    const n = i++;
    return (
      <motion.span
        key={key}
        data-reveal=""
        className="inline-block will-change-transform"
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: "0.45em", filter: "blur(10px)" }}
        animate={reduce ? { opacity: 1 } : { opacity: 1, y: "0em", filter: "blur(0px)" }}
        transition={reduce ? { duration: 0.2 } : { duration: 0.8, ease: EASE_OUT, delay: delay + n * stagger }}
      >
        {w}
      </motion.span>
    );
  };

  return (
    <Tag className={className} aria-label={label}>
      {norm.map((p, pi) => {
        const words = p.text.split(/(\s+)/).filter(Boolean);
        const nodes = words.map((w, wi) => (/^\s+$/.test(w) ? " " : word(w, `${pi}-${wi}`)));
        if (!p.highlight && !p.className) return <span key={pi} aria-hidden>{nodes}</span>;
        if (!p.highlight) return <span key={pi} aria-hidden className={p.className}>{nodes}</span>;
        const sweepAt = delay + i * stagger + 0.25;
        return (
          <motion.span
            key={pi}
            aria-hidden
            data-reveal=""
            className={`marker-sweep ${p.className ?? ""}`}
            initial={{ backgroundSize: "0% 100%" }}
            animate={{ backgroundSize: "100% 100%" }}
            transition={reduce ? { duration: 0 } : { duration: 0.7, ease: EASE_OUT, delay: sweepAt }}
          >
            {nodes}
          </motion.span>
        );
      })}
    </Tag>
  );
}
