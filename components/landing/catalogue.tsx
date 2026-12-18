"use client";

import { useEffect, useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { TransitionLink } from "@/components/motion/transition-link";

const EXAMS = [
  {
    n: "01",
    name: "JEE Main",
    sub: "Physics · Chemistry · Maths",
    facts: ["100 marks · 60 min a subject", "20 MCQs at +4 / −1", "10 numericals, answer any 5", "Full mock: 300 marks · 3 h"],
    href: "/setup",
    tone: "cat-blue",
  },
  {
    n: "02",
    name: "JEE Advanced",
    sub: "Physics · Chemistry · Maths",
    facts: ["60 marks · 1 h a subject", "Single correct +3 / −1", "Multiple correct +4 / −2", "Full mock: 180 marks · 3 h"],
    href: "/setup",
    tone: "cat-pen",
  },
  {
    n: "03",
    name: "CBSE Class 12",
    sub: "Physics · Chemistry · Maths · English",
    facts: ["Board pattern, 3 h papers", "Physics, Chemistry: 70 marks", "Maths, English: 80 marks", "Sections A to E"],
    href: "/setup",
    tone: "cat-paper",
  },
  {
    n: "04",
    name: "CBSE Class 11",
    sub: "Physics · Chemistry · Maths · English",
    facts: ["Board pattern, 3 h papers", "Physics, Chemistry: 70 marks", "Maths, English: 80 marks", "Pick only your chapters"],
    href: "/setup",
    tone: "cat-graphite",
  },
  {
    n: "05",
    name: "Quick 10",
    sub: "Any exam, any chapters",
    facts: ["10 questions", "10 minutes", "Marked as you finish", "For a bus ride or a break"],
    href: "/setup?quick=1",
    tone: "cat-marker",
  },
];

/** The exam catalogue: on a desktop the section pins and the cards travel sideways with the scroll. Phones swipe. */
export function Catalogue() {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)", () => {
      const el = track.current!;
      const distance = () => el.scrollWidth - window.innerWidth + 64;
      gsap.to(el, {
        x: () => -distance(),
        ease: "none",
        scrollTrigger: { trigger: root.current, start: "top top", end: () => `+=${distance()}`, pin: true, scrub: 0.6, invalidateOnRefresh: true },
      });
      gsap.to("[data-cat-progress]", {
        scaleX: 1,
        ease: "none",
        scrollTrigger: { trigger: root.current, start: "top top", end: () => `+=${distance()}`, scrub: true, invalidateOnRefresh: true },
      });
    });
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} id="exams" aria-labelledby="exams-title" className="relative overflow-hidden py-20 lg:flex lg:h-[100svh] lg:flex-col lg:justify-center lg:py-0">
      <div className="mx-auto mb-10 flex w-full max-w-[1320px] items-end justify-between gap-6 px-5 sm:px-8 lg:mb-12">
        <div>
          <p className="eyebrow">04 · Exams</p>
          <h2 id="exams-title" className="mt-5 text-[clamp(2.3rem,5vw,4.6rem)] font-semibold leading-[0.98] tracking-[-0.045em]">
            Choose your paper
          </h2>
        </div>
        <div className="hidden w-48 lg:block">
          <p className="mb-2 text-right font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Keep scrolling</p>
          <div className="h-px bg-border">
            <div data-cat-progress className="h-full origin-left scale-x-0 bg-foreground" />
          </div>
        </div>
      </div>

      <div
        ref={track}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 [scrollbar-width:none] sm:gap-6 sm:px-8 lg:w-max lg:snap-none lg:overflow-visible lg:pl-[max(2rem,calc((100vw-1320px)/2+2rem))]"
      >
        {EXAMS.map((e) => (
          <TransitionLink
            key={e.name}
            href={e.href}
            data-cursor="Open"
            className={`cat-card group relative flex w-[82vw] max-w-[440px] shrink-0 snap-start flex-col overflow-hidden rounded-[1.75rem] p-6 sm:w-[400px] sm:p-8 lg:h-[min(62vh,540px)] lg:w-[440px] ${e.tone}`}
          >
            <div className="flex items-start justify-between">
              <span className="font-mono text-xs tabular opacity-60">{e.n}</span>
              <span className="flex h-11 w-11 items-center justify-center rounded-full border hair transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] group-hover:rotate-45 group-hover:scale-110">
                <ArrowUpRight className="h-5 w-5" aria-hidden />
              </span>
            </div>
            <h3 className="mt-16 text-[clamp(2.4rem,4vw,3.6rem)] font-semibold leading-[0.95] tracking-[-0.05em] lg:mt-auto">
              <span className="draw-line">{e.name}</span>
            </h3>
            <p className="mt-2 text-sm opacity-70">{e.sub}</p>
            <ul className="mt-7 space-y-0 font-mono text-[12px]">
              {e.facts.map((f) => (
                <li key={f} className="border-t hair py-2.5 opacity-85">
                  {f}
                </li>
              ))}
            </ul>
          </TransitionLink>
        ))}
        <div aria-hidden className="w-1 shrink-0 lg:w-16" />
      </div>
    </section>
  );
}
