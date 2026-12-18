"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { cn } from "@/lib/utils";

type Card = { k: string; title: string; text: string; tone: string; visual: React.ReactNode };

const CARDS: Card[] = [
  {
    k: "Explain my mistake",
    title: "A tutor on every wrong answer",
    text: "It reads what you chose, shows where the working went off, and redoes it properly. Ask a follow-up if it still doesn't click.",
    tone: "tone-graphite",
    visual: <TutorVisual />,
  },
  {
    k: "Flashcards",
    title: "Wrong answers turn into flashcards",
    text: "Every miss goes into your review deck. Each card comes back just before you would forget it.",
    tone: "tone-paper",
    visual: <FlashVisual />,
  },
  {
    k: "Photo answers",
    title: "Write it on paper, mark it here",
    text: "For long answers, work it out by hand and take a photo. Your written working is marked with the rest of the paper.",
    tone: "tone-ink",
    visual: <PhotoVisual />,
  },
  {
    k: "Weak chapters",
    title: "See which chapters cost you marks",
    text: "Results split your score by chapter. One tap sets up a paper on your weakest chapters.",
    tone: "tone-graphite",
    visual: <ChapterVisual />,
  },
  {
    k: "Exam hall",
    title: "Feels like the hall, even offline",
    text: "Full screen, the clock, tab-switch checks and keyboard answering. A reload keeps your answers, and an installed app works without internet.",
    tone: "tone-marker",
    visual: <HallVisual />,
  },
];

/** Sticky stacking cards: each feature slides up over the last, which sinks back and dims. */
export function FeatureStack() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const cards = gsap.utils.toArray<HTMLElement>("[data-stack-card]", root.current);
      cards.forEach((card, i) => {
        const next = cards[i + 1];
        if (!next) return;
        gsap.to(card.querySelector("[data-stack-inner]"), {
          scale: 0.9 + i * 0.012,
          ease: "none",
          scrollTrigger: { trigger: next, start: "top bottom", end: "top 20%", scrub: true },
        });
        gsap.to(card.querySelector("[data-stack-shade]"), {
          opacity: 0.55,
          ease: "none",
          scrollTrigger: { trigger: next, start: "top bottom", end: "top 20%", scrub: true },
        });
      });
      // The bars in the chapter card grow when it arrives.
      ScrollTrigger.create({
        trigger: root.current?.querySelector("[data-bars]"),
        start: "top 85%",
        onEnter: (self) => self.trigger?.setAttribute("data-in", "true"),
      });
    }, root);
    return () => mm.revert();
  }, []);

  return (
    <section ref={root} id="after" aria-labelledby="after-title" className="mx-auto max-w-[1320px] px-4 pb-24 sm:px-8">
      <div className="mb-14 grid gap-6 px-1 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <p className="eyebrow">03 · After you submit</p>
          <h2 id="after-title" className="mt-5 max-w-[14ch] text-[clamp(2.3rem,5vw,4.6rem)] font-semibold leading-[0.98] tracking-[-0.045em]">
            Five things you get <span className="font-serif-i">after every paper</span>
          </h2>
        </div>
        <p className="max-w-xs text-[15px] leading-relaxed text-muted-foreground">The score is where it starts. This is the part that moves it up next time.</p>
      </div>

      <ol>
        {CARDS.map((c, i) => (
          <li
            key={c.k}
            data-stack-card
            className="stack-card sticky mb-[8vh] last:mb-0"
            style={{ top: `calc(5.5rem + ${i} * 0.9rem)` }}
          >
            <article data-stack-inner className={cn("relative origin-top overflow-hidden rounded-[2rem] will-change-transform", c.tone)}>
              <div className="grid min-h-[min(74vh,600px)] gap-8 p-6 sm:p-10 md:grid-cols-[0.9fr_1.1fr] md:gap-12">
                <div className="flex flex-col">
                  <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] opacity-70">
                    <span>{c.k}</span>
                    <span className="tabular">0{i + 1} / 05</span>
                  </div>
                  <h3 className="mt-auto max-w-[13ch] pt-10 text-[clamp(2rem,3.8vw,3.6rem)] font-semibold leading-[0.98] tracking-[-0.045em]">{c.title}</h3>
                  <p className="mt-5 max-w-md text-[15px] leading-relaxed opacity-75 sm:text-base">{c.text}</p>
                </div>
                <div className="stack-visual relative flex min-h-[260px] items-center justify-center overflow-hidden rounded-[1.4rem] p-5 sm:p-8">
                  {c.visual}
                </div>
              </div>
              <div data-stack-shade aria-hidden className="pointer-events-none absolute inset-0 bg-black opacity-0" />
            </article>
          </li>
        ))}
      </ol>
    </section>
  );
}

function TutorVisual() {
  return (
    <div aria-hidden className="tutor w-full max-w-md space-y-3 text-[14px]">
      <p className="ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 font-medium text-primary-foreground">Why is 14 m/s wrong?</p>
      <div className="tutor-typing flex w-fit gap-1 rounded-2xl bg-foreground/10 px-4 py-3">
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
      </div>
      <div className="tutor-reply w-fit max-w-[92%] rounded-2xl rounded-bl-md bg-foreground/[0.07] px-4 py-3 leading-relaxed">
        <p>You took t = 1.4 s. From rest, h = ½gt², so t = √(2 × 20 / 10) = <b>2 s</b>.</p>
        <p className="mt-2">Then v = gt = 10 × 2 = <b className="text-[hsl(var(--green))]">20 m/s</b>.</p>
      </div>
      <p className="tutor-follow ml-auto w-fit rounded-2xl rounded-br-md border border-foreground/15 px-4 py-2.5 text-foreground/80">Can I skip finding t?</p>
    </div>
  );
}

function FlashVisual() {
  return (
    <div aria-hidden className="w-full max-w-sm">
      <div className="relative h-56 [perspective:1000px]">
        <div className="absolute inset-x-6 top-4 h-full rotate-[-4deg] rounded-2xl bg-[hsl(214_60%_90%)]" />
        <div className="absolute inset-x-3 top-2 h-full rotate-[3deg] rounded-2xl bg-[hsl(48_90%_82%)]" />
        <div className="flash-card relative h-full [transform-style:preserve-3d]">
          <div className="flip-face absolute inset-0 flex flex-col justify-between rounded-2xl bg-white p-5 shadow-[0_20px_40px_-24px_rgba(0,0,0,.5)]">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[hsl(222_10%_40%)]">Rotational Motion</span>
            <p className="text-lg font-medium leading-snug">Moment of inertia of a thin ring about a diameter?</p>
            <span className="font-mono text-[10px] text-[hsl(222_10%_40%)]">Tap to flip</span>
          </div>
          <div className="flip-face flip-back absolute inset-0 flex flex-col justify-between rounded-2xl bg-[hsl(225_30%_10%)] p-5 text-white">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/50">Answer</span>
            <p className="font-serif-i text-5xl">½ MR²</p>
            <div className="flex gap-2 font-mono text-[10px]">
              <span className="rounded-full bg-white/10 px-2.5 py-1">Again</span>
              <span className="rounded-full bg-[hsl(var(--marker))] px-2.5 py-1 text-[hsl(var(--ink))]">Got it</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PhotoVisual() {
  return (
    <div aria-hidden className="relative w-full max-w-sm">
      <div className="relative overflow-hidden rounded-xl bg-[hsl(45_30%_96%)] p-6 text-[hsl(225_60%_28%)] shadow-[0_30px_60px_-30px_rgba(0,0,0,.6)] [transform:rotate(-2deg)]">
        <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0_27px,hsl(214_50%_80%/0.6)_27px_28px)]" />
        <div className="relative space-y-1 font-serif-i text-[1.45rem] leading-[28px]">
          <p>Q 21. v² = u² + 2gh</p>
          <p>v² = 0 + 2 (10)(20)</p>
          <p>v² = 400</p>
          <p>
            v = <span className="relative">20 m/s</span>
          </p>
        </div>
        <div className="scan-line pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-transparent via-[hsl(205_96%_67%/0.45)] to-transparent [--scan:180px]" />
        <svg viewBox="0 0 60 40" className="photo-tick absolute bottom-4 right-5 h-10 w-14 text-[hsl(4_74%_50%)]">
          <path pathLength={1} d="M6 22 L22 34 L54 6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <span className="absolute -left-2 -top-2 h-6 w-6 rounded-tl-lg border-l-2 border-t-2 border-white/70" />
      <span className="absolute -right-2 -top-2 h-6 w-6 rounded-tr-lg border-r-2 border-t-2 border-white/70" />
      <span className="absolute -bottom-2 -left-2 h-6 w-6 rounded-bl-lg border-b-2 border-l-2 border-white/70" />
      <span className="absolute -bottom-2 -right-2 h-6 w-6 rounded-br-lg border-b-2 border-r-2 border-white/70" />
    </div>
  );
}

function ChapterVisual() {
  const rows = [
    { n: "Motion in a Straight Line", v: 86 },
    { n: "Laws of Motion", v: 71 },
    { n: "Work Energy and Power", v: 58 },
    { n: "Rotational Motion", v: 34, weak: true },
    { n: "Gravitation", v: 41, weak: true },
  ];
  return (
    <div aria-hidden data-bars className="bars w-full max-w-md space-y-4">
      {rows.map((r, i) => (
        <div key={r.n}>
          <div className="mb-1.5 flex justify-between text-[13px]">
            <span className={r.weak ? "text-[hsl(var(--pen))]" : "opacity-80"}>{r.n}</span>
            <span className="tabular font-mono opacity-70">{r.v}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-foreground/10">
            <div
              className={cn("bar h-full origin-left rounded-full", r.weak ? "bg-[hsl(var(--pen))]" : "bg-primary")}
              style={{ ["--w" as string]: r.v / 100, transitionDelay: `${i * 90}ms` }}
            />
          </div>
        </div>
      ))}
      <p className="!mt-6 inline-flex items-center gap-2 rounded-full bg-foreground px-4 py-2 text-[13px] font-semibold text-background">Practise weak topics</p>
    </div>
  );
}

function HallVisual() {
  const keys = ["1", "2", "3", "4", "←", "→"];
  return (
    <div aria-hidden className="w-full max-w-sm space-y-6 text-[hsl(var(--ink))]">
      <div className="flex items-center justify-between rounded-2xl bg-[hsl(var(--ink))] px-5 py-4 text-white">
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/60">Time left</span>
        <span className="hall-clock tabular font-mono text-2xl font-medium sm:text-3xl">02:59:41</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {keys.map((k, i) => (
          <span key={k} className="hall-key flex h-12 w-12 items-center justify-center rounded-xl border border-[hsl(var(--ink)/0.25)] bg-white/50 font-mono text-base font-semibold shadow-[0_3px_0_hsl(var(--ink)/0.25)]" style={{ animationDelay: `${i * 0.45}s` }}>
            {k}
          </span>
        ))}
      </div>
      <div className="hall-toast rounded-2xl border border-[hsl(var(--ink)/0.15)] bg-white/70 px-4 py-3 text-[13px]">
        <p className="font-semibold">Exam restored</p>
        <p className="opacity-70">Your answers were kept. The timer kept running.</p>
      </div>
    </div>
  );
}
