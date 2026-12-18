"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ExamDemo } from "./exam-demo";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    title: "Answer against a real clock",
    text: "The timer, the question palette and +4 / −1 marking work the way the real paper does. A reload keeps your answers.",
  },
  {
    title: "Marked the moment you submit",
    text: "Your score, every right and wrong answer, and how each chapter went, straight away.",
  },
  {
    title: "Every mistake explained",
    text: "Tap Explain my mistake on any wrong answer. It works through your answer step by step, and you can ask follow-ups.",
  },
];
const stepAt = (p: number) => (p < 0.4 ? 0 : p < 0.64 ? 1 : 2);

/**
 * The scroll story. On a desktop the section pins and the scroll plays the paper: pick, submit, marks, explanation.
 * On phones the paper plays by itself (with a pause button) while it is on screen. Under reduced motion it rests
 * on the finished state with every step shown.
 */
export function Story() {
  const section = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(1);
  const [mode, setMode] = useState<"static" | "scrub" | "auto">("static");
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add(
      {
        desk: "(min-width: 1024px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)",
        mob: "(prefers-reduced-motion: no-preference)",
      },
      (ctx) => {
        const { desk, mob } = ctx.conditions as { desk: boolean; mob: boolean };
        if (desk) {
          setMode("scrub");
          setP(0);
          ScrollTrigger.create({
            trigger: pin.current,
            start: "top top",
            end: "+=260%",
            pin: true,
            scrub: true,
            onUpdate: (self) => setP(Math.round(self.progress * 600) / 600),
          });
          gsap.fromTo(
            frame.current,
            { scale: 0.86, rotateX: 18, y: 80, opacity: 0.4 },
            { scale: 1, rotateX: 0, y: 0, opacity: 1, ease: "none", scrollTrigger: { trigger: section.current, start: "top bottom", end: "top top", scrub: true } },
          );
        } else if (mob) {
          setMode("auto");
          setP(0);
        }
        return () => {
          setMode("static");
          setP(1);
        };
      },
      section,
    );
    return () => mm.revert();
  }, []);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Phone autoplay: 11 s through the paper, 3 s holding the result, then again.
  useEffect(() => {
    if (mode !== "auto" || paused || !inView) return;
    let raf = 0;
    let last = performance.now();
    let t = p * 11;
    const loop = (now: number) => {
      t += Math.min(0.1, (now - last) / 1000);
      last = now;
      if (t > 14) t = 0;
      setP(Math.min(1, t / 11));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, paused, inView]);

  const active = stepAt(p);

  return (
    <section ref={section} id="paper" aria-labelledby="paper-title" className="relative">
      <div ref={pin} className="relative flex min-h-[100svh] items-center py-24 lg:py-0">
        <div className="mx-auto grid w-full max-w-[1320px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-[0.78fr_1.22fr] lg:gap-16">
          <div>
            <p className="eyebrow">01 · The paper</p>
            <h2 id="paper-title" className="mt-5 max-w-[12ch] text-[clamp(2.3rem,4.6vw,4.4rem)] font-semibold leading-[0.98] tracking-[-0.045em]">
              Take a paper. <span className="font-serif-i text-primary">Watch it get marked.</span>
            </h2>
            <ol className="mt-10 space-y-1">
              {STEPS.map((s, i) => {
                const on = mode === "static" || i === active;
                const fill = mode === "scrub" ? (i < active ? 1 : i === active ? stepFill(p, i) : 0) : on ? 1 : 0;
                return (
                  <li key={s.title} className={cn("relative grid grid-cols-[2.5rem_1fr] gap-x-2 py-4 transition-opacity duration-500", on ? "opacity-100" : "opacity-35")}>
                    <span className="font-mono text-xs tabular text-muted-foreground">0{i + 1}</span>
                    <div>
                      <h3 className="text-lg font-semibold tracking-[-0.02em]">{s.title}</h3>
                      <p className={cn("mt-1.5 max-w-sm text-[15px] leading-relaxed text-muted-foreground transition-[max-height,opacity] duration-500", mode === "scrub" && !on && "lg:max-h-0 lg:overflow-hidden lg:opacity-0", "max-h-40")}>
                        {s.text}
                      </p>
                    </div>
                    <span aria-hidden className="absolute bottom-0 left-0 right-0 h-px bg-border">
                      <span className="block h-full origin-left bg-primary" style={{ transform: `scaleX(${fill})` }} />
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="relative [perspective:1400px]">
            <div aria-hidden className="absolute -inset-10 -z-10 rounded-[3rem] bg-[radial-gradient(closest-side,hsl(var(--glow)/0.22),transparent)] blur-2xl" />
            <div ref={frame} className="origin-bottom will-change-transform">
              <ExamDemo progress={p} />
            </div>
            {mode === "auto" && (
              <button
                type="button"
                onClick={() => setPaused((v) => !v)}
                className="ml-auto mt-3 flex h-11 items-center gap-2 rounded-full border border-border bg-card/80 px-4 text-sm text-muted-foreground backdrop-blur hover:text-foreground"
              >
                {paused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
                {paused ? "Play demo" : "Pause demo"}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function stepFill(p: number, i: number) {
  const bounds = [0, 0.4, 0.64, 1];
  return Math.max(0, Math.min(1, (p - bounds[i]) / (bounds[i + 1] - bounds[i])));
}
