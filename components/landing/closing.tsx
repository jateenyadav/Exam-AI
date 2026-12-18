"use client";

import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { LogoMark, Wordmark } from "@/components/brand/site-header";
import { Magnetic } from "@/components/motion/magnetic";
import { TransitionLink } from "@/components/motion/transition-link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const COLUMNS = [
  {
    head: "Practise",
    links: [
      { href: "/setup", label: "Start a mock test" },
      { href: "/setup?quick=1", label: "Quick 10" },
      { href: "/review", label: "Flashcards" },
    ],
  },
  {
    head: "You",
    links: [
      { href: "/dashboard", label: "My progress" },
      { href: "/settings", label: "Settings" },
    ],
  },
  {
    head: "On this page",
    links: [
      { href: "#paper", label: "The paper" },
      { href: "#after", label: "After you submit" },
      { href: "#exams", label: "Exams" },
    ],
  },
];

/** The close: a big line whose letters fall into place with the scroll (GSAP SplitText), then the footer. */
export function Closing() {
  const root = useRef<HTMLElement>(null);
  const line = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger, SplitText);
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      if (!line.current) return;
      const split = SplitText.create(line.current, { type: "words,chars", wordsClass: "split-word", aria: "auto" });
      gsap.from(split.chars, {
        yPercent: 110,
        rotate: 8,
        opacity: 0,
        stagger: 0.018,
        ease: "power3.out",
        scrollTrigger: { trigger: line.current, start: "top 85%", end: "top 35%", scrub: 0.8 },
      });
      gsap.fromTo(
        "[data-giant]",
        { yPercent: 30 },
        { yPercent: 0, ease: "none", scrollTrigger: { trigger: "[data-giant]", start: "top bottom", end: "bottom bottom", scrub: true } },
      );
      return () => split.revert();
    }, root);
    return () => mm.revert();
  }, []);

  const year = new Date().getFullYear();

  return (
    <footer ref={root} className="relative overflow-hidden border-t border-border/70 pt-28 sm:pt-40">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[70%] bg-[radial-gradient(60%_60%_at_50%_0%,hsl(var(--glow)/0.16),transparent_70%)]" />
      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8">
        <h2 ref={line} className="max-w-[15ch] text-[clamp(2.8rem,8vw,7.6rem)] font-semibold leading-[0.95] tracking-[-0.055em]">
          Your next paper is ready when <span className="font-serif-i font-normal text-primary">you are.</span>
        </h2>
        <div className="mt-12 flex flex-col gap-4 min-[420px]:flex-row min-[420px]:items-center">
          <Magnetic strength={0.35} max={14}>
            <TransitionLink href="/setup" className={cn(buttonVariants({ size: "lg" }), "h-14 w-full rounded-full px-8 text-base min-[420px]:w-auto")}>
              Start a mock test
              <ArrowRight className="h-4 w-4" aria-hidden />
            </TransitionLink>
          </Magnetic>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Free · No sign-up · About a minute to your first question</p>
        </div>

        <div className="mt-28 grid gap-10 border-t border-border/70 pt-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <a href="#top" className="group inline-flex min-h-10 items-center gap-2.5" aria-label="ExamAce, back to top">
              <LogoMark />
              <Wordmark />
            </a>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">Practice papers for CBSE Class 11 and 12, JEE Main and JEE Advanced.</p>
          </div>
          {COLUMNS.map((c) => (
            <nav key={c.head} aria-label={c.head}>
              <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{c.head}</p>
              <ul className="space-y-1">
                {c.links.map((l) => (
                  <li key={l.label}>
                    {l.href.startsWith("#") ? (
                      <a href={l.href} className="group inline-flex min-h-[44px] items-center text-[15px]">
                        <span className="draw-line pb-0.5">{l.label}</span>
                      </a>
                    ) : (
                      <TransitionLink href={l.href} className="group inline-flex min-h-[44px] items-center text-[15px]">
                        <span className="draw-line pb-0.5">{l.label}</span>
                      </TransitionLink>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="mt-12 flex flex-wrap justify-between gap-3 border-t border-border/70 py-6 font-mono text-[11px] text-muted-foreground">
          <span>© {year} ExamAce</span>
          <span>Not affiliated with CBSE or NTA.</span>
        </p>
      </div>
      <p data-giant aria-hidden className="giant-word select-none text-center font-display font-semibold">
        ExamAce
      </p>
    </footer>
  );
}
