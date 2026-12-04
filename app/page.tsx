"use client";

import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { ArrowRight, Atom, Camera, Flame, GraduationCap, LineChart, MessageCircleQuestion, NotebookPen, Rocket, ShieldCheck, Sparkles, Star, Target, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/brand/site-header";
import { LevelTower } from "@/components/clay/level-tower";
import { BadgeShelf } from "@/components/clay/badges";
import { badgesFor } from "@/lib/progress";

const examModes = [
  { label: "Class 11 CBSE", desc: "Physics, Chemistry, Maths, English", icon: GraduationCap, tile: "bg-tone-sky", edge: "shadow-[0_5px_0_hsl(var(--sky-fg))]" },
  { label: "Class 12 CBSE", desc: "Physics, Chemistry, Maths, English", icon: Atom, tile: "bg-tone-teal", edge: "shadow-[0_5px_0_hsl(var(--teal-fg))]" },
  { label: "JEE Mains", desc: "Physics, Chemistry, Maths", icon: Rocket, tile: "bg-tone-pink", edge: "shadow-[0_5px_0_hsl(var(--pink-fg))]" },
  { label: "JEE Advanced", desc: "Physics, Chemistry, Maths", icon: Trophy, tile: "bg-tone-amber", edge: "shadow-[0_5px_0_hsl(var(--amber-fg))]" },
];

const steps = [
  { n: "1", coin: "bg-tone-pink", title: "Pick your exam", text: "Class 11, Class 12, JEE Mains or Advanced, and only the chapters you want." },
  { n: "2", coin: "bg-tone-lemon", title: "Take the paper", text: "A fresh paper in the real pattern, with the timer and negative marking." },
  { n: "3", coin: "bg-tone-sky", title: "Level up from it", text: "Marks in minutes, a tutor for each mistake, XP for the attempt." },
];

// The badge row on the home page: what a student has after one week of practice.
const DEMO_DAY = new Date("2026-12-04T10:00:00");
const demoBadges = badgesFor(
  [
    { id: "1", subject: "Physics", mode: "jee_mains", createdAt: "2026-12-01T10:00:00", percentage: 48 },
    { id: "2", subject: "Chemistry", mode: "jee_mains", createdAt: "2026-12-02T10:00:00", percentage: 64 },
    { id: "3", subject: "Mathematics", mode: "jee_mains", createdAt: "2026-12-03T10:00:00", percentage: 71 },
    { id: "4", subject: "Physics", mode: "jee_mains", createdAt: "2026-12-04T10:00:00", percentage: 83 },
  ],
  DEMO_DAY,
);

export default function HomePage() {
  const reduce = useReducedMotion();
  // Always animate to the end state; under reduced motion it gets there at once (an empty prop set
  // would leave the server-rendered opacity: 0 in place).
  const enter = (delay: number) => ({
    initial: { opacity: 0, y: 24, scale: 0.97 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 120, damping: 16, delay },
  });

  return (
    <div className="min-h-screen overflow-x-clip">
      <SiteHeader>
        <Link href="/dashboard" className="hidden min-[380px]:inline-flex">
          <Button variant="ghost" size="sm" className="h-10 px-3">My level</Button>
        </Link>
        <Link href="/setup">
          <Button size="sm" className="h-10 px-4 sm:px-5">Start a test</Button>
        </Link>
      </SiteHeader>

      {/* Hero */}
      <section className="container mx-auto px-4 pb-14 pt-10 md:pb-20 md:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="text-center lg:text-left">
            <motion.p {...enter(0)} className="mb-5 inline-flex items-center gap-2 rounded-full bg-card px-4 py-2 text-sm font-semibold shadow-soft">
              <Sparkles className="h-4 w-4 text-tone-pink" aria-hidden />
              CBSE Class 11 &amp; 12 · JEE Mains · JEE Advanced
            </motion.p>
            <motion.h1 {...enter(0.08)} className="text-balance text-[2.6rem] font-extrabold leading-[1.02] sm:text-6xl lg:text-[4.6rem]">
              Mock tests that actually <span className="marker">level you up.</span>
            </motion.h1>
            <motion.p {...enter(0.16)} className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground lg:mx-0">
              Get a fresh paper in the real exam pattern, answer by typing or with a photo of your rough work, and see your marks in minutes. Every paper earns XP. Every wrong answer comes back as a flashcard until you get it right.
            </motion.p>
            <motion.div {...enter(0.24)} className="mt-8 flex flex-col items-stretch justify-center gap-3 min-[420px]:flex-row min-[420px]:items-center lg:justify-start">
              <Link href="/setup">
                <Button size="lg" className="h-14 w-full px-8 text-base min-[420px]:w-auto">
                  Start a mock test
                  <ArrowRight aria-hidden />
                </Button>
              </Link>
              <Link href="/dashboard">
                <Button variant="outline" size="lg" className="h-14 w-full px-8 text-base min-[420px]:w-auto">
                  See my level
                </Button>
              </Link>
            </motion.div>
            <motion.p {...enter(0.3)} className="mt-5 text-sm font-medium text-muted-foreground">Free · No sign-up · Install it and practise offline</motion.p>
          </div>

          {/* The tower: a preview of a student on level 4. */}
          <motion.div {...enter(0.12)} className="relative mx-auto w-full max-w-[560px]">
            <div className="clay relative overflow-hidden bg-[linear-gradient(160deg,hsl(var(--sky-soft)),hsl(var(--card))_45%,hsl(var(--pink-soft)))]">
              <LevelTower level={4} progress={62} className="aspect-[1/1] w-full sm:aspect-[5/4.4]" />
            </div>
            <div aria-hidden className="float-slow absolute -left-2 top-8 flex items-center gap-2 rounded-2xl bg-card px-3 py-2 text-sm font-bold shadow-lift sm:-left-6">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-tone-lemon text-tone-lemon-fg"><Star className="h-4 w-4 fill-current" /></span>
              +158 XP
            </div>
            <div aria-hidden className="float-slow absolute -right-1 top-1/2 flex items-center gap-2 rounded-2xl bg-card px-3 py-2 text-sm font-bold shadow-lift [animation-delay:-2s] sm:-right-5">
              <Flame className="flame h-5 w-5 text-tone-amber" />
              4-day streak
            </div>
            <div aria-hidden className="float-slow absolute bottom-6 left-6 rounded-2xl bg-foreground px-3 py-2 text-sm font-bold text-background shadow-lift [animation-delay:-4s]">
              Lv 4 · Locked in
            </div>
          </motion.div>
        </div>
      </section>

      {/* How a run works */}
      <section className="container mx-auto px-4 py-12 md:py-16">
        <h2 className="mb-10 text-center text-3xl font-extrabold sm:text-4xl">One paper, three steps</h2>
        <ol className="relative grid gap-5 md:grid-cols-3">
          {steps.map((s) => (
            <li key={s.n} className="clay relative p-6 pt-5 text-center">
              <span className={`relative mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full font-display text-2xl font-extrabold text-ink shadow-[0_4px_0_hsl(var(--foreground)/0.2),inset_0_2px_0_hsl(0_0%_100%/0.4)] ${s.coin}`}>
                {s.n}
              </span>
              <h3 className="text-xl font-bold">{s.title}</h3>
              <p className="mt-2 text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Features as a bento of clay tiles */}
      <section className="container mx-auto px-4 py-12 md:py-16">
        <div className="mb-10 text-center">
          <h2 className="text-3xl font-extrabold sm:text-4xl">What you get after every paper</h2>
          <p className="mt-3 text-lg text-muted-foreground">A score is the start. Here&apos;s the rest.</p>
        </div>
        <div className="grid gap-5 md:grid-cols-6">
          {/* Tutor */}
          <div className="clay lift p-6 md:col-span-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-tone-pink text-ink"><MessageCircleQuestion className="h-5 w-5" aria-hidden /></span>
              <h3 className="text-xl font-bold">A tutor for each mistake</h3>
            </div>
            <p className="mt-2 max-w-lg text-muted-foreground">Tap &ldquo;Explain my mistake&rdquo; on any wrong answer. It goes through your working step by step, and you can ask follow-ups.</p>
            <div aria-hidden className="mt-5 space-y-2 text-sm">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 font-medium text-primary-foreground">Why is my answer 20 m/s?</p>
              <p className="w-fit max-w-[90%] rounded-2xl rounded-bl-md bg-tone-pink-soft px-4 py-2.5 text-tone-pink-fg">You used v = u + at with u = 4, but the ball starts from rest, so u = 0. Redo step 2 with that and you get 16 m/s.</p>
              <p className="flex w-fit gap-1 rounded-2xl bg-muted px-4 py-3">
                <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground" />
              </p>
            </div>
          </div>
          {/* Notebook */}
          <div className="clay lift p-6 md:col-span-2">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-tone-lemon text-tone-lemon-fg"><NotebookPen className="h-5 w-5" aria-hidden /></span>
            <h3 className="mt-3 text-xl font-bold">Mistake notebook</h3>
            <p className="mt-2 text-muted-foreground">Wrong answers become flashcards. Each one comes back right before you&apos;d forget it.</p>
            <div aria-hidden className="relative mt-5 h-24">
              <div className="absolute inset-x-6 top-3 h-20 rotate-[-5deg] rounded-2xl bg-tone-sky-soft" />
              <div className="absolute inset-x-3 top-1.5 h-20 rotate-[3deg] rounded-2xl bg-tone-pink-soft" />
              <div className="absolute inset-x-0 top-0 flex h-20 items-center justify-center rounded-2xl border-2 border-border bg-card px-3 text-center text-sm font-semibold">
                What is the SI unit of magnetic flux?
              </div>
            </div>
          </div>
          {[
            { icon: Target, tile: "bg-tone-sky text-ink", title: "Real exam patterns", text: "CBSE and JEE sections and marking, negative marks included." },
            { icon: Camera, tile: "bg-tone-teal text-ink", title: "Snap your working", text: "Solve on paper, take a photo, and it gets marked like typed answers." },
            { icon: LineChart, tile: "bg-tone-amber text-ink", title: "Weak topics, one tap", text: "See which chapters cost you marks and get a paper on just those." },
          ].map((f) => (
            <div key={f.title} className="clay lift group p-6 md:col-span-2">
              <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${f.tile}`}><f.icon className="wiggle h-5 w-5" aria-hidden /></span>
              <h3 className="mt-3 text-xl font-bold">{f.title}</h3>
              <p className="mt-2 text-muted-foreground">{f.text}</p>
            </div>
          ))}
          <div className="clay lift group flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center md:col-span-6">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-foreground text-background"><ShieldCheck className="wiggle h-5 w-5" aria-hidden /></span>
            <div>
              <h3 className="text-xl font-bold">Feels like the real exam hall, even offline</h3>
              <p className="mt-1 text-muted-foreground">Timer, full screen and tab-switch checks. A reload keeps your answers. Install it on your phone and you can take papers without internet.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Progression */}
      <section className="container mx-auto px-4 py-12 md:py-16">
        <div className="clay overflow-hidden p-6 sm:p-10">
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div>
              <h2 className="text-3xl font-extrabold sm:text-4xl">XP, levels and badges</h2>
              <p className="mt-3 text-lg text-muted-foreground">
                Finishing a paper gives 50 XP, and your score adds up to 150 more. Each level needs a bit more XP than the last. Practise on back-to-back days to keep your streak going.
              </p>
            </div>
            <BadgeShelf badges={demoBadges} />
          </div>
        </div>
      </section>

      {/* Exams */}
      <section className="container mx-auto px-4 pb-20 pt-12 md:pt-16">
        <h2 className="mb-3 text-center text-3xl font-extrabold sm:text-4xl">Choose your exam</h2>
        <p className="mb-10 text-center text-lg text-muted-foreground">Pick one and you&apos;re in the exam hall in under a minute.</p>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {examModes.map((m) => (
            <Link
              key={m.label}
              href="/setup"
              className={`group relative flex flex-col rounded-[1.75rem] p-6 text-ink transition-transform duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] hover:-translate-y-1.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring active:translate-y-1 ${m.tile} ${m.edge}`}
            >
              <span className="mb-8 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/25 shadow-[inset_0_2px_0_hsl(0_0%_100%/0.35)]">
                <m.icon className="wiggle h-7 w-7" strokeWidth={2.2} aria-hidden />
              </span>
              <h3 className="text-2xl font-extrabold">{m.label}</h3>
              <p className="mt-1 font-medium opacity-90">{m.desc}</p>
              <span className="mt-5 inline-flex items-center gap-1.5 font-bold">
                Start <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <footer className="pb-10">
        <div className="container mx-auto px-4 text-center text-sm font-medium text-muted-foreground">
          <p>ExamAce · Practice papers for CBSE and JEE students</p>
        </div>
      </footer>
    </div>
  );
}
