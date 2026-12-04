/**
 * Progression: XP, levels, day streaks and badges, worked out from the student's finished exams.
 * Everything here is derived from real exam results (nothing is stored), so it can't drift.
 */

export type FinishedExam = {
  id: string;
  subject: string;
  mode: string;
  createdAt: string | Date;
  percentage: number;
};

/** XP for one finished exam: 50 for showing up, up to 150 more for the score. */
export function xpForExam(percentage: number): number {
  const pct = Math.max(0, Math.min(100, Number.isFinite(percentage) ? percentage : 0));
  return 50 + Math.round(pct * 1.5);
}

/** Total XP needed to reach `level` (level 1 starts at 0). Each level costs 50 XP more than the last. */
export function xpToReach(level: number): number {
  const n = Math.max(0, Math.floor(level) - 1);
  return 100 * n + 25 * n * (n - 1);
}

const RANKS: { from: number; name: string }[] = [
  { from: 1, name: "Fresher" },
  { from: 2, name: "Warming up" },
  { from: 4, name: "Locked in" },
  { from: 6, name: "Grinder" },
  { from: 9, name: "Topper energy" },
  { from: 12, name: "Exam boss" },
];

export function rankFor(level: number): string {
  let name = RANKS[0].name;
  for (const r of RANKS) if (level >= r.from) name = r.name;
  return name;
}

export type LevelInfo = {
  xp: number;
  level: number;
  rank: string;
  /** XP earned inside the current level. */
  into: number;
  /** XP the current level costs in total. */
  span: number;
  /** XP still needed for the next level. */
  toNext: number;
  /** 0–100 progress through the current level. */
  pct: number;
};

export function levelFor(xp: number): LevelInfo {
  const total = Math.max(0, Math.floor(xp));
  let level = 1;
  while (xpToReach(level + 1) <= total) level++;
  const start = xpToReach(level);
  const span = xpToReach(level + 1) - start;
  const into = total - start;
  return { xp: total, level, rank: rankFor(level), into, span, toNext: span - into, pct: (into / span) * 100 };
}

/** Local calendar day as YYYY-MM-DD (streaks follow the student's own clock). */
function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}

export type Streak = {
  /** Days in a row with at least one finished exam, ending today or yesterday (0 if broken). */
  current: number;
  best: number;
  /** True when today already has an exam. */
  doneToday: boolean;
};

export function streakFor(exams: Pick<FinishedExam, "createdAt">[], now: Date = new Date()): Streak {
  const days = new Set(exams.map((e) => dayKey(new Date(e.createdAt))));
  if (days.size === 0) return { current: 0, best: 0, doneToday: false };

  const sorted = Array.from(days).sort();
  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(`${sorted[i - 1]}T12:00:00`);
    run = dayKey(addDays(prev, 1)) === sorted[i] ? run + 1 : 1;
    best = Math.max(best, run);
  }

  const today = dayKey(now);
  const doneToday = days.has(today);
  let cursor = doneToday ? now : addDays(now, -1);
  let current = 0;
  while (days.has(dayKey(cursor))) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, best, doneToday };
}

export type BadgeKey =
  | "first"
  | "five"
  | "ten"
  | "eighty"
  | "ninetyfive"
  | "streak3"
  | "streak7"
  | "allround"
  | "comeback";

export type Badge = {
  key: BadgeKey;
  name: string;
  how: string;
  earned: boolean;
  /** e.g. "3 / 5"; shown on badges not earned yet. */
  progress: string;
  /** 0–1, for picking the next goal. */
  ratio: number;
};

function subjectGroup(subject: string): string {
  const s = subject.toLowerCase();
  if (s.startsWith("phys")) return "physics";
  if (s.startsWith("chem")) return "chemistry";
  if (s.startsWith("math")) return "mathematics";
  return s;
}

/** Biggest jump (in percentage points) between one exam and the next one in the same subject. */
function bestComeback(exams: FinishedExam[]): number {
  const bySubject = new Map<string, FinishedExam[]>();
  for (const e of [...exams].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))) {
    const k = subjectGroup(e.subject);
    bySubject.set(k, [...(bySubject.get(k) ?? []), e]);
  }
  let best = 0;
  for (const list of Array.from(bySubject.values())) {
    for (let i = 1; i < list.length; i++) best = Math.max(best, list[i].percentage - list[i - 1].percentage);
  }
  return best;
}

export function badgesFor(exams: FinishedExam[], now: Date = new Date()): Badge[] {
  const count = exams.length;
  const top = Math.max(0, ...exams.map((e) => e.percentage));
  const streak = streakFor(exams, now);
  const core = ["physics", "chemistry", "mathematics"];
  const taken = new Set(exams.map((e) => subjectGroup(e.subject)));
  const coreDone = core.filter((s) => taken.has(s)).length;
  const jump = bestComeback(exams);

  const make = (key: BadgeKey, name: string, how: string, have: number, need: number, unit = ""): Badge => ({
    key,
    name,
    how,
    earned: have >= need,
    progress: `${Math.min(Math.round(have), need)}${unit} / ${need}${unit}`,
    ratio: Math.max(0, Math.min(1, have / need)),
  });

  return [
    make("first", "First paper", "Finish your first exam", count, 1),
    make("five", "Five down", "Finish 5 exams", count, 5),
    make("ten", "Double digits", "Finish 10 exams", count, 10),
    make("eighty", "80+ club", "Score 80% or more once", top, 80, "%"),
    make("ninetyfive", "Almost perfect", "Score 95% or more once", top, 95, "%"),
    make("streak3", "3-day streak", "Practise 3 days in a row", streak.best, 3),
    make("streak7", "Week on fire", "Practise 7 days in a row", streak.best, 7),
    make("allround", "All-rounder", "Take Physics, Chemistry and Maths", coreDone, 3),
    make("comeback", "Comeback", "Beat your last score in a subject by 10 points", jump, 10),
  ];
}

/** The locked badge you're closest to: the dashboard shows it as the next goal. */
export function nextGoal(badges: Badge[]): Badge | null {
  const open = badges.filter((b) => !b.earned);
  if (open.length === 0) return null;
  return open.reduce((a, b) => (b.ratio > a.ratio ? b : a));
}

export type Progression = {
  level: LevelInfo;
  streak: Streak;
  badges: Badge[];
  goal: Badge | null;
};

export function progressionFor(exams: FinishedExam[], now: Date = new Date()): Progression {
  const xp = exams.reduce((sum, e) => sum + xpForExam(e.percentage), 0);
  const badges = badgesFor(exams, now);
  return { level: levelFor(xp), streak: streakFor(exams, now), badges, goal: nextGoal(badges) };
}
