"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

type W = { t: string; c?: "serif" | "pen" };
const WORDS: W[] = [
  ..."A mark tells you how you did.".split(" ").map((t) => ({ t })),
  { t: "The" },
  { t: "red", c: "pen" },
  { t: "pen", c: "pen" },
  { t: "tells" },
  { t: "you" },
  { t: "why.", c: "serif" },
  ..."ExamAce gives you both, for every question, in minutes.".split(" ").map((t) => ({ t })),
];

/** The giant type moment: one statement, set very large, whose words light up as it scrolls through. */
export function Statement() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const el = root.current;
    if (!el) return;
    const words = Array.from(el.querySelectorAll<HTMLElement>(".st-word"));
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      words.forEach((w) => (w.dataset.on = "false"));
      ScrollTrigger.create({
        trigger: el.querySelector("p"),
        start: "top 80%",
        end: "bottom 50%",
        scrub: true,
        onUpdate: (self) => {
          const n = Math.round(self.progress * words.length);
          words.forEach((w, i) => (w.dataset.on = String(i < n)));
        },
      });
      return () => words.forEach((w) => (w.dataset.on = "true"));
    });
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} aria-label="What you get" className="mx-auto max-w-[1320px] px-5 py-28 sm:px-8 sm:py-40">
      <p className="eyebrow mb-10">02 · Why it works</p>
      <p className="text-[clamp(2.2rem,6.4vw,6.4rem)] font-semibold leading-[1.02] tracking-[-0.05em]">
        {WORDS.map((w, i) => (
          <span key={i}>
            <span data-on="true" className={`st-word ${w.c === "serif" ? "st-serif font-serif-i font-normal" : ""} ${w.c === "pen" ? "st-pen" : ""}`}>
              {w.t}
            </span>{" "}
          </span>
        ))}
      </p>
    </section>
  );
}
