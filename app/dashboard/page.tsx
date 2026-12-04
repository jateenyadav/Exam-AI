"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ArrowRight, ClipboardList, Flame, Gauge, LogOut, Plus, Smartphone, Star, Trophy, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { useExamStore } from "@/lib/store/exam-store";
import { StudyPanel } from "@/components/dashboard/study-panel";
import { SiteHeader } from "@/components/brand/site-header";
import { MODE_LABELS, subjectStyle } from "@/lib/subject-colors";
import { scoreBand } from "@/lib/score-band";
import { progressionFor, xpForExam } from "@/lib/progress";
import { LevelTower } from "@/components/clay/level-tower";
import { XpBar } from "@/components/clay/xp-bar";
import { CountUp } from "@/components/clay/count-up";
import { BadgeShelf, BADGE_LOOK } from "@/components/clay/badges";
import { loadHistory, type HistorySession } from "@/lib/device/history";
import { device } from "@/lib/device/store";

type SessionData = HistorySession;

interface StudentData {
  name: string;
  /** Signed in on the server (cloud history), not only this device. */
  server: boolean;
  sessions: SessionData[];
}

const modeLabels = MODE_LABELS;

/** Small chip with the subject's colour and icon. */
function SubjectChip({ subject }: { subject: string }) {
  const st = subjectStyle(subject);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${st.chip}`}>
      <st.icon className="h-3.5 w-3.5" aria-hidden />
      {st.label}
    </span>
  );
}

/** Score with its band word, e.g. "0/100 · Needs work". */
function ScoreBadge({ percentage, children }: { percentage: number; children: React.ReactNode }) {
  const band = scoreBand(percentage);
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-sm font-bold tabular-nums ${band.chip}`}>
      {children}
      <span className="text-xs font-semibold opacity-90">· {band.word}</span>
    </span>
  );
}

export default function DashboardPage() {
  const { toast } = useToast();
  const reduce = useReducedMotion();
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
          setStudent({ name: h.student?.name || device.profile()?.name || "there", server: Boolean(h.student), sessions: h.sessions });
        } else setSignedOut(true);
      } catch {
        toast({ title: "Couldn't load your dashboard", variant: "destructive" });
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [toast]);

  const completedSessions = useMemo(() => student?.sessions.filter((s) => s.result) || [], [student]);
  const subjectStats = getSubjectStats(completedSessions);
  const recentExams = completedSessions.slice(0, 10);
  const prog = useMemo(
    () =>
      progressionFor(
        completedSessions.map((s) => ({ id: s.id, subject: s.subject, mode: s.mode, createdAt: s.createdAt, percentage: s.result!.percentage })),
      ),
    [completedSessions],
  );

  const enter = (delay: number) => ({
    initial: { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 140, damping: 18, delay },
  });

  if (!student) {
    return (
      <div className="min-h-screen">
        <SiteHeader sticky={false}>
          <Link href="/setup">
            <Button size="sm" className="h-10 px-5">Start a test</Button>
          </Link>
        </SiteHeader>

        <div className="container mx-auto max-w-md px-4 py-14">
          <motion.div {...enter(0)} className="clay overflow-hidden" aria-live="polite">
            <LevelTower level={1} progress={0} className="h-64 w-full bg-[linear-gradient(160deg,hsl(var(--sky-soft)),hsl(var(--card))_50%,hsl(var(--pink-soft)))]" />
            <div className="p-6 text-center">
              <h1 className="text-2xl font-extrabold">Your level lives here</h1>
              <p className="mt-2 text-muted-foreground">
                {isLoading
                  ? "Loading your progress…"
                  : signedOut
                    ? "No papers on this device yet. Finish one and you'll start climbing from Level 1."
                    : "Something went wrong loading your history."}
              </p>
              <Link href="/setup" className="mt-6 block">
                <Button size="lg" className="w-full" disabled={isLoading}>
                  {isLoading ? "Loading…" : "Take your first paper"}
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  const bestPercentage = Math.max(...completedSessions.map((s) => s.result?.percentage || 0), 0);
  const avgPercentage =
    completedSessions.length > 0
      ? completedSessions.reduce((sum, s) => sum + (s.result?.percentage || 0), 0) / completedSessions.length
      : 0;
  const { level, streak, goal } = prog;
  const firstName = student.name.trim().split(/\s+/)[0] || student.name;
  const GoalIcon = goal ? BADGE_LOOK[goal.key].icon : Trophy;

  return (
    <div className="min-h-screen">
      <SiteHeader compact>
        <Link href="/setup">
          <Button size="sm" className="h-10 px-4">
            <Plus className="hidden sm:block" aria-hidden />
            New paper
          </Button>
        </Link>
        {student.server && <Button
          variant="ghost"
          size="sm"
          className="h-10"
          onClick={async () => {
            await fetch("/api/session", { method: "DELETE" }).catch(() => null);
            useExamStore.getState().resetExam();
            setStudent(null);
            setSignedOut(true);
          }}
        >
          <LogOut className="hidden sm:block" aria-hidden />
          Sign out
        </Button>}
      </SiteHeader>

      <div className="container mx-auto max-w-6xl px-4 py-8">
        {/* Player card: the tower on one side, level, XP, streak and next goal on the other. */}
        <motion.section {...enter(0)} className="clay mb-6 grid overflow-hidden md:grid-cols-[0.95fr_1.05fr]">
          <LevelTower
            level={level.level}
            progress={level.pct}
            className="h-72 bg-[linear-gradient(160deg,hsl(var(--sky-soft)),hsl(var(--card))_50%,hsl(var(--pink-soft)))] md:h-auto md:min-h-[400px]"
          />
          <div className="flex flex-col justify-center gap-6 p-6 sm:p-8">
            <div>
              <p className="font-semibold text-muted-foreground">Hey {firstName}, here&apos;s your climb</p>
              <div className="mt-2 flex flex-wrap items-end gap-3">
                <h1 className="text-5xl font-extrabold leading-none sm:text-6xl">Level {level.level}</h1>
                <span className="mb-1 rounded-full bg-foreground px-3 py-1 text-sm font-bold text-background">{level.rank}</span>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-baseline justify-between gap-3 text-sm font-semibold">
                <span>
                  <CountUp to={level.into} /> / {level.span} XP
                </span>
                <span className="text-muted-foreground">{level.toNext} XP to Level {level.level + 1}</span>
              </div>
              <XpBar pct={level.pct} label={`Level ${level.level} progress`} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
              <div className={`flex items-center gap-3 rounded-2xl p-3.5 ${streak.current > 0 ? "bg-tone-amber-soft text-tone-amber-fg" : "clay-well"}`}>
                <Flame className={`h-8 w-8 shrink-0 ${streak.current > 0 ? "flame text-tone-amber" : "text-muted-foreground"}`} aria-hidden />
                <div className="min-w-0">
                  <p className="font-display text-lg font-extrabold leading-tight">
                    {streak.current > 0 ? `${streak.current}-day streak` : "No streak yet"}
                  </p>
                  <p className="text-xs font-semibold opacity-80">
                    {streak.current === 0
                      ? "Finish a paper today to start one"
                      : streak.doneToday
                        ? `Done for today · best ${streak.best}`
                        : "Take a paper today to keep it"}
                  </p>
                </div>
              </div>
              <div className="clay-well flex items-center gap-3 rounded-2xl p-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card">
                  <GoalIcon className="h-5 w-5 text-tone-pink" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-extrabold leading-tight">{goal ? `Next: ${goal.name}` : "Every badge earned"}</p>
                  {goal ? (
                    <>
                      <p className="text-xs font-semibold text-muted-foreground">{goal.how} · {goal.progress}</p>
                      <Progress value={goal.ratio * 100} className="mt-1.5 h-1.5" indicatorClassName="bg-tone-pink" />
                    </>
                  ) : (
                    <p className="text-xs font-semibold text-muted-foreground">Keep climbing for levels</p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/setup">
                <Button size="lg" className="w-full">
                  {streak.current > 0 && !streak.doneToday ? "Keep the streak: start a paper" : "Start a paper"}
                  <ArrowRight aria-hidden />
                </Button>
              </Link>
              <Link href="/setup?quick=1">
                <Button size="lg" variant="outline" className="w-full">
                  <Zap className="text-tone-pink" aria-hidden />
                  Quick 10
                </Button>
              </Link>
            </div>
          </div>
        </motion.section>

        {/* Stats */}
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: "Papers done", value: completedSessions.length, decimals: 0, suffix: "", icon: ClipboardList, tile: "bg-tone-sky text-ink" },
            { label: "Average score", value: avgPercentage, decimals: 1, suffix: "%", icon: Gauge, tile: "bg-tone-lemon text-ink", pct: avgPercentage },
            { label: "Best score", value: bestPercentage, decimals: 0, suffix: "%", icon: Trophy, tile: "bg-tone-pink text-ink", pct: bestPercentage },
            { label: "Total XP", value: level.xp, decimals: 0, suffix: "", icon: Star, tile: "bg-tone-amber text-ink" },
          ].map((stat, i) => (
            <motion.div key={stat.label} {...enter(0.08 + i * 0.05)} className="clay lift group p-4 sm:p-5">
              <span className={`mb-3 flex h-11 w-11 items-center justify-center rounded-2xl shadow-[inset_0_2px_0_hsl(0_0%_100%/0.35)] ${stat.tile}`}>
                <stat.icon className="wiggle h-5 w-5" strokeWidth={2.4} aria-hidden />
              </span>
              <div className="font-display text-3xl font-extrabold leading-tight">
                <CountUp to={stat.value} decimals={stat.decimals} suffix={stat.suffix} delay={150 + i * 80} />
              </div>
              <p className="text-sm font-semibold text-muted-foreground">{stat.label}</p>
              {completedSessions.length > 0 && stat.pct !== undefined && (
                <p className={`text-xs font-bold ${scoreBand(stat.pct).text}`}>{scoreBand(stat.pct).word}</p>
              )}
            </motion.div>
          ))}
        </div>

        {/* Badges */}
        <motion.section {...enter(0.2)} className="clay mb-6 p-6">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-extrabold">Badges</h2>
            <p className="text-sm font-semibold text-muted-foreground">
              {prog.badges.filter((b) => b.earned).length} of {prog.badges.length} earned
            </p>
          </div>
          <BadgeShelf badges={prog.badges} />
        </motion.section>

        <StudyPanel />

        {/* Subject Performance */}
        {Object.keys(subjectStats).length > 0 && (
          <section className="clay mb-6 p-6">
            <h2 className="mb-5 text-xl font-extrabold">By subject</h2>
            <div className="space-y-5">
              {Object.entries(subjectStats).map(([key, data]) => {
                const band = scoreBand(data.avgPercentage);
                return (
                  <div key={key}>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2">
                        <SubjectChip subject={data.subject} />
                        <span className="font-semibold">{modeLabels[data.mode] || data.mode}</span>
                      </span>
                      <span className="text-muted-foreground">
                        <span className={`font-bold ${band.text}`}>{data.avgPercentage.toFixed(1)}% · {band.word}</span> avg ({data.count} paper{data.count === 1 ? "" : "s"})
                      </span>
                    </div>
                    <Progress value={data.avgPercentage} className="h-3" indicatorClassName={band.bar} />
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Recent Exams */}
        <h2 className="mb-4 text-xl font-extrabold">Recent papers</h2>
        {recentExams.length === 0 ? (
          <div className="clay p-8 text-center">
            <p className="mb-4 text-muted-foreground">No papers yet. Your first one gets you off Level 1.</p>
            <Link href="/setup">
              <Button>Take your first paper</Button>
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {recentExams.map((session) => {
              const st = subjectStyle(session.subject);
              return (
                <li key={session.id} className="clay lift flex flex-wrap items-center gap-3 p-4 sm:flex-nowrap">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${st.tile}`}>
                    <st.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold">{modeLabels[session.mode] || session.mode}</span>
                      <SubjectChip subject={session.subject} />
                      {session.quick && <span className="rounded-full bg-tone-pink-soft px-2 py-0.5 text-xs font-bold text-tone-pink-fg">Quick 10</span>}
                      {session.onDevice && (
                        <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold text-muted-foreground" title="Saved in this browser">
                          <Smartphone className="h-3 w-3" aria-hidden /> This device
                        </span>
                      )}
                      {session.status !== "completed" && (
                        <span className="rounded-full border px-2 py-0.5 text-xs capitalize text-muted-foreground">{session.status.replace(/_/g, " ")}</span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(session.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap sm:justify-end">
                    {session.result && (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-tone-lemon-soft px-2.5 py-1 text-sm font-bold text-tone-lemon-fg">
                        <Star className="h-3.5 w-3.5 fill-current" aria-hidden />+{xpForExam(session.result.percentage)} XP
                      </span>
                    )}
                    {session.result && (
                      <ScoreBadge percentage={session.result.percentage}>
                        {session.result.marksObtained}/{session.totalMarks}
                      </ScoreBadge>
                    )}
                    <Link href={`/results?sessionId=${session.id}`} className="ml-auto">
                      <Button variant="outline" size="sm" className="h-10">
                        Details
                        <ArrowRight aria-hidden />
                      </Button>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function getSubjectStats(sessions: SessionData[]) {
  const stats: Record<string, { mode: string; subject: string; totalPercentage: number; count: number; avgPercentage: number }> = {};

  for (const session of sessions) {
    if (!session.result) continue;
    const key = `${session.mode} - ${session.subject}`;
    if (!stats[key]) {
      stats[key] = { mode: session.mode, subject: session.subject, totalPercentage: 0, count: 0, avgPercentage: 0 };
    }
    stats[key].totalPercentage += session.result.percentage;
    stats[key].count += 1;
  }

  for (const key of Object.keys(stats)) {
    stats[key].avgPercentage = stats[key].totalPercentage / stats[key].count;
  }

  return stats;
}
