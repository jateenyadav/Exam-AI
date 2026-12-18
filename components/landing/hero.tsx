"use client";

import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { InkField } from "./ink-field";
import { Headline } from "./headline";
import { Magnetic } from "@/components/motion/magnetic";
import { TransitionLink } from "@/components/motion/transition-link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TIMETABLE = [
  { exam: "JEE Main", spec: "300 marks · 3 h" },
  { exam: "JEE Advanced", spec: "180 marks · 3 h" },
  { exam: "CBSE Physics", spec: "70 marks · 3 h" },
  { exam: "Quick 10", spec: "10 questions · 10 min" },
];

/** Full-screen hero: the ink shader as the ground, the headline set very large on it, a timetable of real patterns. */
export function Hero() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add(
      "(prefers-reduced-motion: no-preference)",
      () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        });
        tl.to("[data-hero-ground]", { scale: 1.12, yPercent: 12, ease: "none" }, 0)
          .to("[data-hero-copy]", { yPercent: -18, opacity: 0.1, ease: "none" }, 0)
          .to("[data-hero-side]", { yPercent: -40, opacity: 0, ease: "none" }, 0);
      },
      root,
    );
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} id="top" className="ink-hero relative isolate flex min-h-[640px] flex-col overflow-hidden h-[100svh]">
      <div data-hero-ground className="absolute inset-0 -z-10 origin-top">
        <InkField className="absolute inset-0" />
        <div aria-hidden className="ruled absolute inset-0" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-background" />
      </div>

      <div className="mx-auto flex w-full max-w-[1320px] flex-1 flex-col px-5 pb-8 pt-28 sm:px-8 sm:pb-10 lg:pt-32">
        <div className="flex items-start justify-between gap-8">
          <p data-enter data-ink-guard="2" className="eyebrow max-w-[18rem] leading-relaxed" style={{ ["--d" as string]: "700ms" }}>
            Practice papers for CBSE 11, 12 and JEE
          </p>
          <dl
            data-hero-side
            data-enter
            data-ink-guard="2"
            className="hidden w-[300px] shrink-0 font-mono text-[11px] md:block"
            style={{ ["--d" as string]: "1000ms" }}
          >
            <p className="mb-2 uppercase tracking-[0.18em] text-muted-foreground">Real patterns</p>
            {TIMETABLE.map((r) => (
              <div key={r.exam} className="flex justify-between gap-4 border-t border-foreground/10 py-2">
                <dt className="text-foreground/80">{r.exam}</dt>
                <dd className="tabular text-muted-foreground">{r.spec}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div data-hero-copy className="mt-auto">
          <div data-ink-guard="1">
            <Headline
              className="max-w-[14ch] text-[clamp(2.6rem,6.5vw,7rem)] font-semibold leading-[0.95] tracking-[-0.055em] md:max-w-none"
              parts={[{ text: "Mock papers for CBSE and JEE, " }, { text: "marked in minutes.", mark: true, br: true }]}
            />
          </div>
          <div className="mt-8 grid items-end gap-7 md:grid-cols-[1fr_auto] md:gap-10">
            <p
              data-enter
              data-ink-guard="2"
              className="max-w-[34rem] text-[17px] leading-relaxed text-muted-foreground sm:text-lg"
              style={{ ["--d" as string]: "1150ms" }}
            >
              Pick your chapters and get a fresh paper in the real pattern, clock and negative marking included. Submit, and every wrong answer comes
              back explained.
            </p>
            <div data-enter data-ink-guard="2" className="flex flex-col gap-3" style={{ ["--d" as string]: "1300ms" }}>
              <div className="flex flex-col gap-3 min-[420px]:flex-row">
                <Magnetic strength={0.35} max={14}>
                  <TransitionLink
                    href="/setup"
                    className={cn(buttonVariants({ size: "lg" }), "h-14 w-full rounded-full px-8 text-base min-[420px]:w-auto")}
                  >
                    Start a mock test
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </TransitionLink>
                </Magnetic>
                <TransitionLink
                  href="/setup?quick=1"
                  className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-14 rounded-full px-7 text-base")}
                >
                  Try Quick 10
                </TransitionLink>
              </div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Free · No sign-up · Works offline</p>
            </div>
          </div>
        </div>
      </div>

      <a
        href="#paper"
        data-enter
        data-ink-guard="2"
        style={{ ["--d" as string]: "1500ms" }}
        className="group absolute inset-x-0 bottom-6 mx-auto hidden w-fit flex-col items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground lg:flex"
      >
        Scroll
        <span className="scroll-cue relative block h-10 w-px overflow-hidden bg-foreground/15" />
      </a>
    </section>
  );
}
