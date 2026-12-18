"use client";

import "@/components/dashboard/dashboard.css";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, LogOut, Plus, Trophy, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useExamStore } from "@/lib/store/exam-store";
import { StudyPanel } from "@/components/dashboard/study-panel";
import { LogoMark, Wordmark } from "@/components/brand/site-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { progressionFor, xpForExam } from "@/lib/progress";
import { CountUp, Magnetic } from "@/components/motion";
import { TransitionLink } from "@/components/motion/transition-link";
import { BADGE_LOOK } from "@/components/clay/badges";
import { Button, buttonVariants } from "@/components/ui/button";
import { loadHistory, type HistorySession } from "@/lib/device/history";
import { device } from "@/lib/device/store";
import { cn } from "@/lib/utils";
import { useSeen } from "@/components/dashboard/use-seen";
import {
  BadgeStamps,
  BlankSheet,
  LevelNumeral,
  PaperSheet,
  ScoreChart,
  SparkBars,
  SparkLine,
  StreakSheet,
  SubjectBars,
  XpRule,
  lastDays,
} from "@/components/dashboard/ledger";

type SessionData = HistorySession;

interface StudentData {
  name: string;
  /** Signed in on the server (cloud history), not only this device. */
  server: boolean;
  sessions: SessionData[];
}

const WRAP = "mx-auto w-full max-w-[1280px] px-5 sm:px-8";

function Eyebrow({ n, children }: { n?: string; children: React.ReactNode }) {
  return (
    <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
      {n && <span className="mr-2 text-primary">{n}</span>}
      {children}
    </p>
  );
}

/** Top bar: logo back home, a new paper, theme, and sign out for cloud accounts. */
function DashNav({ onSignOut }: { onSignOut?: () => void }) {
  return (
    <header className="absolute inset-x-0 top-0 z-40">
      <div className={cn(WRAP, "flex h-20 items-center justify-between gap-2")}>
        <TransitionLink
          href="/"
          aria-label="ExamAce home"
          className="flex min-h-10 min-w-10 items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <LogoMark />
          <Wordmark className="hidden min-[380px]:inline" />
        </TransitionLink>
        <nav
          className="flex items-center gap-1 sm:gap-1.5"
          aria-label="Dashboard"
        >
          <TransitionLink
            href="/setup"
            className={cn(buttonVariants({ size: "sm" }), "h-10 px-4")}
          >
            <Plus className="hidden sm:block" aria-hidden />
            New paper
          </TransitionLink>
          {onSignOut && (
            <Button
              variant="ghost"
              size="sm"
              className="h-10"
              onClick={onSignOut}
            >
              <LogOut className="hidden sm:block" aria-hidden />
              Sign out
            </Button>
          )}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}

export default function DashboardPage() {
  const { toast } = useToast();
  const [student, setStudent] = useState<StudentData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);

  // The session cookie identifies the student — no e-mail lookup (that let anyone read anyone's history).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Cloud history (if the server's database works) plus papers kept on this device.
        const h = await loadHistory();
        if (cancelled) return;
        if (h.student || h.sessions.length) {
          setStudent({
            name: h.student?.name || device.profile()?.name || "there",
            server: Boolean(h.student),
            sessions: h.sessions,
          });
        } else setSignedOut(true);
      } catch {
        toast({
          title: "Couldn't load your dashboard",
          variant: "destructive",
        });
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [toast]);

  const completedSessions = useMemo(
    () => student?.sessions.filter((s) => s.result) || [],
    [student],
  );
  const prog = useMemo(
    () =>
      progressionFor(
        completedSessions.map((s) => ({
          id: s.id,
          subject: s.subject,
          mode: s.mode,
          createdAt: s.createdAt,
          percentage: s.result!.percentage,
        })),
      ),
    [completedSessions],
  );

  if (!student)
    return (
      <EmptyLedger loading={isLoading} failed={!isLoading && !signedOut} />
    );

  const signOut = async () => {
    await fetch("/api/session", { method: "DELETE" }).catch(() => null);
    useExamStore.getState().resetExam();
    setStudent(null);
    setSignedOut(true);
  };

  return (
    <div className="min-h-screen overflow-x-clip">
      <DashNav onSignOut={student.server ? signOut : undefined} />
      <main>
        <LedgerHero
          student={student}
          completed={completedSessions}
          prog={prog}
        />
        <StatStrip completed={completedSessions} xp={prog.level.xp} />
        {completedSessions.length > 0 && (
          <TrendSection completed={completedSessions} />
        )}
        <section
          className={cn(WRAP, "pb-20 pt-20 sm:pb-28 sm:pt-28")}
          aria-labelledby="today-h"
        >
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4 sm:mb-14">
            <div>
              <Eyebrow n="03">Today</Eyebrow>
              <h2
                id="today-h"
                className="mt-3 text-4xl font-semibold tracking-[-0.03em] sm:text-5xl"
              >
                Today&apos;s{" "}
                <span className="font-serif-i font-normal">revision</span>
              </h2>
            </div>
            <p className="max-w-sm text-sm text-muted-foreground">
              Cards from your mistakes come back when they are due. Weak
              chapters turn into a short paper in one tap.
            </p>
          </div>
          <StudyPanel />
        </section>
        <PapersSection sessions={student.sessions.slice(0, 9)} />
        <BadgesSection badges={prog.badges} />
        <footer className={WRAP}>
          <div className="flex flex-col gap-6 border-t border-border py-12 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
              Next paper?{" "}
              <span className="font-serif-i font-normal text-primary">
                Ten minutes is enough.
              </span>
            </p>
            <div className="flex flex-wrap gap-3">
              <TransitionLink
                href="/setup?quick=1"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                )}
              >
                <Zap aria-hidden />
                Quick 10
              </TransitionLink>
              <TransitionLink
                href="/"
                className={cn(buttonVariants({ variant: "ghost", size: "lg" }))}
              >
                Back to home
              </TransitionLink>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}

/* ---------- 01 · The ledger: giant level, rank, XP, 14-day sheet, next goal ---------- */

function LedgerHero({
  student,
  completed,
  prog,
}: {
  student: StudentData;
  completed: SessionData[];
  prog: ReturnType<typeof progressionFor>;
}) {
  const [ref, seen] = useSeen<HTMLElement>(0.1);
  const { level, streak, goal } = prog;
  const firstName = student.name.trim().split(/\s+/)[0] || student.name;
  const days = useMemo(() => lastDays(completed), [completed]);
  const GoalIcon = goal ? BADGE_LOOK[goal.key].icon : Trophy;

  return (
    <section
      ref={ref}
      data-seen={seen}
      className="db-band pb-16 pt-28 sm:pb-20 sm:pt-32"
      aria-labelledby="lvl-h"
    >
      <div className={cn(WRAP, "grid gap-12 lg:grid-cols-12 lg:gap-10")}>
        <div className="lg:col-span-7">
          <div className="db-in">
            <Eyebrow n="01">Progress · {firstName}</Eyebrow>
          </div>
          <h1 id="lvl-h" className="sr-only">
            Level {level.level}, {level.rank}
          </h1>
          <div className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-4">
            <LevelNumeral level={level.level} pct={level.pct} />
            <div className="db-in pb-3" style={{ ["--d" as string]: 250 }}>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                Level {level.level} · rank
              </p>
              <p className="font-serif-i mt-1 text-5xl leading-none sm:text-6xl">
                {level.rank}
              </p>
            </div>
          </div>
          <div
            className="db-in mt-10 max-w-xl"
            style={{ ["--d" as string]: 400 }}
          >
            <div className="mb-3 flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium tabular-nums">
                <CountUp to={level.into} delay={500} />{" "}
                <span className="text-muted-foreground">/ {level.span} XP</span>
              </span>
              <span className="text-muted-foreground">
                {level.toNext} XP to Level {level.level + 1}
              </span>
            </div>
            <XpRule pct={level.pct} />
          </div>
        </div>

        <div className="lg:col-span-5 lg:pt-6">
          <div
            className="db-in rounded-[1.5rem] border border-border bg-card/70 p-6 backdrop-blur-sm sm:p-7"
            style={{ ["--d" as string]: 300 }}
          >
            <div className="flex items-baseline justify-between gap-3">
              <Eyebrow>Last 14 days</Eyebrow>
              <span className="font-mono text-[11px] text-muted-foreground">
                Best {streak.best}
              </span>
            </div>
            <p className="mt-3 text-3xl font-semibold tracking-[-0.02em]">
              {streak.current > 0 ? (
                <>
                  {streak.current}-day{" "}
                  <span className="font-serif-i font-normal text-primary">
                    streak
                  </span>
                </>
              ) : (
                "No streak yet"
              )}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {streak.current === 0
                ? "Finish a paper today to start one."
                : streak.doneToday
                  ? "Done for today. Come back tomorrow to keep it."
                  : "Take a paper today to keep it going."}
            </p>
            <div className="mt-6">
              <StreakSheet days={days} />
            </div>

            <div className="mt-7 flex items-center gap-4 border-t border-border pt-5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border">
                <GoalIcon className="h-5 w-5 text-primary" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {goal ? `Next badge: ${goal.name}` : "Every badge earned"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {goal
                    ? `${goal.how} · ${goal.progress}`
                    : "Keep going for levels."}
                </p>
                {goal && (
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-foreground/10">
                    <div
                      className="sub-bar h-full rounded-full bg-primary"
                      style={{
                        ["--w" as string]: goal.ratio,
                        ["--d" as string]: 700,
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          <div
            className="db-in mt-5 flex flex-col gap-3 sm:flex-row"
            style={{ ["--d" as string]: 450 }}
          >
            <Magnetic className="w-full sm:flex-1">
              <TransitionLink
                href="/setup"
                className={cn(buttonVariants({ size: "lg" }), "w-full")}
              >
                {streak.current > 0 && !streak.doneToday
                  ? "Keep the streak"
                  : "Start a paper"}
                <ArrowRight aria-hidden />
              </TransitionLink>
            </Magnetic>
            <TransitionLink
              href="/setup?quick=1"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "w-full sm:w-auto",
              )}
            >
              <Zap aria-hidden />
              Quick 10
            </TransitionLink>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- 02 · Numbers with their sparklines ---------- */

function StatStrip({
  completed,
  xp,
}: {
  completed: SessionData[];
  xp: number;
}) {
  const [ref, seen] = useSeen<HTMLElement>(0.3);
  const asc = useMemo(() => [...completed].reverse(), [completed]);
  const scores = asc.map((s) => s.result!.percentage);
  const running = scores.map(
    (_, i) => scores.slice(0, i + 1).reduce((a, b) => a + b, 0) / (i + 1),
  );
  let acc = 0;
  const xpLine = scores.map((p) => (acc += xpForExam(p)));
  const perDay = lastDays(completed).map((d) => d.count);
  const avg = scores.length ? running[running.length - 1] : 0;
  const best = scores.length ? Math.max(...scores) : 0;

  const stats = [
    {
      label: "Papers done",
      value: completed.length,
      decimals: 0,
      suffix: "",
      spark: <SparkBars values={perDay} />,
      note: "per day, last 14",
    },
    {
      label: "Average score",
      value: avg,
      decimals: 1,
      suffix: "%",
      spark: <SparkLine values={running} />,
      note: "running average",
    },
    {
      label: "Best score",
      value: best,
      decimals: 0,
      suffix: "%",
      spark: <SparkLine values={scores} mark="max" />,
      note: "every paper",
    },
    {
      label: "Total XP",
      value: xp,
      decimals: 0,
      suffix: "",
      spark: <SparkLine values={xpLine} max={Math.max(1, xp)} />,
      note: "added up",
    },
  ];

  return (
    <section
      ref={ref}
      data-seen={seen}
      className="border-y border-border"
      aria-label="Your numbers"
    >
      <dl className={cn(WRAP, "grid grid-cols-2 lg:grid-cols-4")}>
        {stats.map((s, i) => (
          <div
            key={s.label}
            className={cn(
              "db-in flex flex-col gap-4 py-7 sm:py-9",
              i % 2 === 1 && "border-l border-border pl-5 sm:pl-8",
              i % 2 === 0 && i > 0 && "lg:border-l lg:border-border lg:pl-8",
              i < 2 && "border-b border-border lg:border-b-0",
              i % 2 === 0 && "pr-5 sm:pr-8",
            )}
            style={{ ["--d" as string]: i * 90 }}
          >
            <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              {s.label}
            </dt>
            <dd className="font-display text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">
              <CountUp
                to={s.value}
                decimals={s.decimals}
                suffix={s.suffix}
                delay={150 + i * 90}
              />
            </dd>
            <div>
              {s.spark}
              <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground/80">
                {s.note}
              </p>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ---------- 02 · Score trend + by subject ---------- */

function TrendSection({ completed }: { completed: SessionData[] }) {
  const [ref, seen] = useSeen<HTMLElement>(0.2);
  const asc = useMemo(() => [...completed].reverse().slice(-12), [completed]);
  const rows = useMemo(() => {
    const m = new Map<
      string,
      { key: string; mode: string; subject: string; sum: number; count: number }
    >();
    for (const s of completed) {
      const key = `${s.mode} - ${s.subject}`;
      const r = m.get(key) || {
        key,
        mode: s.mode,
        subject: s.subject,
        sum: 0,
        count: 0,
      };
      r.sum += s.result!.percentage;
      r.count += 1;
      m.set(key, r);
    }
    return Array.from(m.values())
      .map((r) => ({ ...r, avg: r.sum / r.count }))
      .sort((a, b) => b.avg - a.avg);
  }, [completed]);

  const first = asc[0]?.result!.percentage ?? 0;
  const last = asc[asc.length - 1]?.result!.percentage ?? 0;
  const delta = Math.round(last - first);

  return (
    <section
      ref={ref}
      data-seen={seen}
      className={cn(
        WRAP,
        "grid gap-12 py-16 sm:py-24 lg:grid-cols-12 lg:gap-10",
      )}
      aria-labelledby="trend-h"
    >
      <div className="lg:col-span-8">
        <div className="db-in mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow n="02">Score trend</Eyebrow>
            <h2
              id="trend-h"
              className="mt-3 text-4xl font-semibold tracking-[-0.03em] sm:text-5xl"
            >
              Every paper,{" "}
              <span className="font-serif-i font-normal">in order</span>
            </h2>
          </div>
          {asc.length > 1 && (
            <p className="text-sm text-muted-foreground">
              <span
                className={cn(
                  "font-display text-2xl font-semibold tabular-nums",
                  delta >= 0 ? "text-tone-green-fg" : "text-tone-coral-fg",
                )}
              >
                {delta >= 0 ? "+" : ""}
                {delta}
              </span>{" "}
              points, first to latest
            </p>
          )}
        </div>
        <div className="db-in" style={{ ["--d" as string]: 150 }}>
          <ScoreChart sessions={asc} />
        </div>
      </div>
      <div
        className="db-in lg:col-span-4 lg:border-l lg:border-border lg:pl-10"
        style={{ ["--d" as string]: 250 }}
      >
        <Eyebrow>By subject</Eyebrow>
        <div className="mt-8">
          <SubjectBars rows={rows} />
        </div>
      </div>
    </section>
  );
}

/* ---------- 04 · Marked papers ---------- */

function PapersSection({ sessions }: { sessions: SessionData[] }) {
  const [ref, seen] = useSeen<HTMLElement>(0.15);
  return (
    <section
      ref={ref}
      data-seen={seen}
      className="relative overflow-hidden bg-muted/40 py-16 sm:py-24"
      aria-labelledby="papers-h"
    >
      <div className={WRAP}>
        <div className="db-in mb-12 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow n="04">Marked papers</Eyebrow>
            <h2
              id="papers-h"
              className="mt-3 text-4xl font-semibold tracking-[-0.03em] sm:text-5xl"
            >
              Back from the{" "}
              <span className="font-serif-i font-normal text-[hsl(var(--pen))]">
                red pen
              </span>
            </h2>
          </div>
          <p className="max-w-xs text-sm text-muted-foreground">
            Open any sheet for the full marking, chapter by chapter, with every
            wrong answer explained.
          </p>
        </div>
        <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-6">
          {sessions.map((s, i) => (
            <li
              key={s.id}
              className={cn("db-in", paperSpan(i, sessions.length))}
              style={{ ["--d" as string]: i * 80 }}
            >
              <PaperSheet s={s} i={i} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * Rows that never leave a sheet on its own. Up to three sheets a row on large screens, rows as even as the count
 * allows, the shorter (wider) rows first so the latest papers lead. Two a row on tablets, with the latest paper
 * across the full width when the count is odd.
 */
function paperSpan(i: number, n: number) {
  const rows = Math.ceil(n / 3);
  const short = rows * 3 - n; // rows holding one sheet fewer than three
  const sizes = Array.from({ length: rows }, (_, r) => (r < short ? 3 - 1 : 3)).map((c) => (n < 3 ? n : c));
  let row = 0;
  for (let k = i; k >= sizes[row]; row++) k -= sizes[row];
  const lg = { 1: "lg:col-span-6", 2: "lg:col-span-3", 3: "lg:col-span-2" }[sizes[row] as 1 | 2 | 3];
  const sm = n % 2 === 1 && i === 0 ? "sm:col-span-2" : "";
  return cn(sm, lg);
}

/* ---------- 05 · Badges ---------- */

function BadgesSection({
  badges,
}: {
  badges: ReturnType<typeof progressionFor>["badges"];
}) {
  const [ref, seen] = useSeen<HTMLElement>(0.2);
  const earned = badges.filter((b) => b.earned).length;
  return (
    <section
      ref={ref}
      data-seen={seen}
      className={cn(WRAP, "py-16 sm:py-24")}
      aria-labelledby="badges-h"
    >
      <div className="db-in mb-12 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow n="05">Badges</Eyebrow>
          <h2
            id="badges-h"
            className="mt-3 text-4xl font-semibold tracking-[-0.03em] sm:text-5xl"
          >
            {earned} of {badges.length}{" "}
            <span className="font-serif-i font-normal">stamped</span>
          </h2>
        </div>
      </div>
      <BadgeStamps badges={badges} />
    </section>
  );
}

/* ---------- Nothing yet: a blank answer sheet ---------- */

function EmptyLedger({
  loading,
  failed,
}: {
  loading: boolean;
  failed: boolean;
}) {
  const [ref, seen] = useSeen<HTMLElement>(0.1);
  return (
    <div className="min-h-screen overflow-x-clip">
      <DashNav />
      <main>
        <section
          ref={ref}
          data-seen={seen}
          className="db-band flex min-h-[100svh] items-center pb-16 pt-28 sm:pt-32"
          aria-live="polite"
        >
          <div className={cn(WRAP, "grid items-center gap-12 lg:grid-cols-12")}>
            <div className="lg:col-span-6">
              <div className="db-in">
                <Eyebrow n="01">Progress</Eyebrow>
              </div>
              <div className="mt-6">
                <LevelNumeral level={1} pct={0} />
              </div>
              <h1
                className="db-in mt-8 text-4xl font-semibold tracking-[-0.03em] sm:text-5xl"
                style={{ ["--d" as string]: 200 }}
              >
                {loading ? (
                  "Opening your ledger…"
                ) : failed ? (
                  "We couldn't load your history"
                ) : (
                  <>
                    Your level{" "}
                    <span className="font-serif-i font-normal">lives here</span>
                  </>
                )}
              </h1>
              <p
                className="db-in mt-4 max-w-md text-muted-foreground"
                style={{ ["--d" as string]: 300 }}
              >
                {loading
                  ? "Checking this device and your account for finished papers."
                  : failed
                    ? "Reload the page to try again. Papers saved on this device are not lost."
                    : "No papers on this device yet. Finish one and it lands here, marked, with your level, streak and score trend."}
              </p>
              <div
                className="db-in mt-8 flex flex-col gap-3 sm:flex-row"
                style={{ ["--d" as string]: 400 }}
              >
                <Magnetic className="w-full sm:w-auto">
                  <TransitionLink
                    href="/setup"
                    aria-disabled={loading}
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "w-full",
                      loading && "pointer-events-none opacity-60",
                    )}
                  >
                    {loading ? "Loading…" : "Take your first paper"}
                    {!loading && <ArrowRight aria-hidden />}
                  </TransitionLink>
                </Magnetic>
                <TransitionLink
                  href="/setup?quick=1"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "w-full sm:w-auto",
                  )}
                >
                  <Zap aria-hidden />
                  Try Quick 10
                </TransitionLink>
              </div>
            </div>
            <div
              className="db-in lg:col-span-5 lg:col-start-8"
              style={{ ["--d" as string]: 300 }}
            >
              <div className="rotate-[1.5deg]">
                <BlankSheet />
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
