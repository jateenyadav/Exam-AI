"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Lock } from "lucide-react";
import type { Badge } from "@/lib/progress";
import { xpForExam } from "@/lib/progress";
import { scoreBand } from "@/lib/score-band";
import { MODE_LABELS, subjectStyle } from "@/lib/subject-colors";
import { BADGE_LOOK } from "@/components/clay/badges";
import type { HistorySession } from "@/lib/device/history";
import { cn } from "@/lib/utils";

/* Presentational pieces of the progress ledger. Their entrances play when an ancestor gets data-seen="true". */

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The last 14 local days, oldest first, with how many papers were finished on each. */
export function lastDays(sessions: HistorySession[], n = 14, now = new Date()) {
  const counts = new Map<string, number>();
  for (const s of sessions) {
    const k = dayKey(new Date(s.createdAt));
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (n - 1 - i));
    const k = dayKey(d);
    return { key: k, date: d, count: counts.get(k) || 0, today: i === n - 1 };
  });
}

const fmtDay = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/* ---------- Giant level numeral ---------- */

export function LevelNumeral({ level, pct }: { level: number; pct: number }) {
  const n = String(level).padStart(2, "0");
  return (
    <span
      className="lvl-num font-display"
      style={{ ["--fill" as string]: `${Math.max(4, Math.min(100, pct))}%` }}
      aria-hidden
    >
      <span className="lvl-ghost" aria-hidden>
        {n}
      </span>
      <span className="lvl-fill" aria-hidden>
        {n}
      </span>
    </span>
  );
}

export function XpRule({ pct }: { pct: number }) {
  return (
    <div
      className="xp-rule"
      style={{ ["--w" as string]: Math.max(0.01, pct / 100) }}
      aria-hidden
    >
      <i />
    </div>
  );
}

/* ---------- 14-day OMR sheet ---------- */

const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];

export function StreakSheet({ days }: { days: ReturnType<typeof lastDays> }) {
  return (
    <ol
      className="grid grid-cols-7 gap-x-2.5 gap-y-3 sm:gap-x-3.5"
      aria-label="Papers finished in the last 14 days"
    >
      {days.map((d, i) => (
        <li key={d.key} className="flex flex-col items-center gap-1.5">
          <span
            className="font-mono text-[10px] uppercase text-muted-foreground"
            aria-hidden
          >
            {WEEKDAY[d.date.getDay()]}
          </span>
          <span
            className="omr"
            data-on={d.count > 0}
            data-today={d.today}
            style={{ ["--d" as string]: i * 45 }}
            aria-label={`${fmtDay(d.date)}${d.today ? " (today)" : ""}: ${d.count ? `${d.count} paper${d.count > 1 ? "s" : ""}` : "no paper"}`}
          >
            <span>{d.date.getDate()}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/* ---------- Sparklines ---------- */

export function SparkBars({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-9 items-end gap-[3px]" aria-hidden>
      {values.map((v, i) => (
        <span
          key={i}
          className={cn(
            "spark-bar flex-1 rounded-[2px]",
            v ? "bg-primary" : "bg-foreground/10",
          )}
          style={{
            height: `${v ? 25 + (v / max) * 75 : 12}%`,
            ["--d" as string]: i * 30,
          }}
        />
      ))}
    </div>
  );
}

export function SparkLine({
  values,
  max = 100,
  mark,
}: {
  values: number[];
  max?: number;
  mark?: "max" | "last";
}) {
  if (values.length < 2) {
    return (
      <div
        className="h-9 border-b border-dashed border-foreground/20"
        aria-hidden
      />
    );
  }
  const top = Math.max(max, ...values);
  const pts = values.map(
    (v, i) => [(i / (values.length - 1)) * 100, 34 - (v / top) * 30] as const,
  );
  const d = pts
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`)
    .join(" ");
  const mi =
    mark === "max" ? values.indexOf(Math.max(...values)) : values.length - 1;
  return (
    <div className="draw-x relative h-9" aria-hidden>
      <svg
        viewBox="0 0 100 36"
        preserveAspectRatio="none"
        className="h-full w-full overflow-visible"
      >
        <path d={`${d} L100,36 L0,36 Z`} fill="hsl(var(--primary) / 0.12)" />
        <path
          d={d}
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth="1.75"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-[0_0_0_3px_hsl(var(--background))]"
        style={{ left: `${pts[mi][0]}%`, top: `${(pts[mi][1] / 36) * 100}%` }}
      />
    </div>
  );
}

/* ---------- Score trend chart ---------- */

function smooth(points: [number, number][]) {
  if (points.length < 2) return "";
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return d;
}

export function ScoreChart({ sessions }: { sessions: HistorySession[] }) {
  const [active, setActive] = useState<number | null>(null);
  const n = sessions.length;
  const xs = (i: number) => (n === 1 ? 50 : 4 + (i / (n - 1)) * 92);
  const ys = (p: number) => 100 - Math.max(2, Math.min(98, p));
  const pts = sessions.map(
    (s, i) => [xs(i), ys(s.result!.percentage)] as [number, number],
  );
  const line = smooth(pts);
  const a = active === null ? null : sessions[active];

  return (
    <div className="relative">
      <div
        className="relative h-[240px] sm:h-[300px]"
        onMouseLeave={() => setActive(null)}
      >
        {/* Band guides */}
        {[
          { at: 75, word: "Strong" },
          { at: 50, word: "Getting there" },
        ].map((g) => (
          <div
            key={g.at}
            className="absolute inset-x-0 border-t border-dashed border-foreground/15"
            style={{ top: `${100 - g.at}%` }}
            aria-hidden
          >
            <span className="absolute right-6 -translate-y-full pb-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {g.at}% · {g.word}
            </span>
          </div>
        ))}
        <div
          className="absolute inset-x-0 bottom-0 border-t border-foreground/20"
          aria-hidden
        />
        {line && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="draw-x absolute inset-0 h-full w-full overflow-visible"
            aria-hidden
          >
            <defs>
              <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
                <stop
                  offset="0"
                  stopColor="hsl(var(--primary))"
                  stopOpacity="0.28"
                />
                <stop
                  offset="1"
                  stopColor="hsl(var(--primary))"
                  stopOpacity="0"
                />
              </linearGradient>
            </defs>
            <path
              d={`${line} L${pts[n - 1][0]},100 L${pts[0][0]},100 Z`}
              fill="url(#trend-fill)"
            />
            <path
              d={line}
              fill="none"
              stroke="hsl(var(--primary))"
              strokeWidth="2.5"
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
            />
          </svg>
        )}
        {sessions.map((s, i) => {
          const band = scoreBand(s.result!.percentage);
          return (
            <button
              key={s.id}
              type="button"
              className="chart-dot focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-active={active === i}
              style={{
                left: `${pts[i][0]}%`,
                top: `${pts[i][1]}%`,
                ["--c" as string]: band.stroke,
                ["--d" as string]: i * 60,
              }}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              aria-label={`${fmtDay(s.createdAt)}, ${s.subject}: ${Math.round(s.result!.percentage)}%, ${band.word}`}
            >
              <i />
            </button>
          );
        })}
        {a && active !== null && (
          <div
            className="chart-tip rounded-xl border border-border bg-popover px-3 py-2 text-left shadow-lg"
            style={{
              left: `${Math.min(86, Math.max(14, pts[active][0]))}%`,
              top: `${pts[active][1]}%`,
            }}
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {fmtDay(a.createdAt)} · {MODE_LABELS[a.mode] || a.mode}
            </p>
            <p className="mt-0.5 text-sm font-semibold">
              {a.subject} ·{" "}
              <span className={scoreBand(a.result!.percentage).text}>
                {Math.round(a.result!.percentage)}%
              </span>
            </p>
          </div>
        )}
      </div>
      <div
        className="mt-3 flex justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground"
        aria-hidden
      >
        <span>{fmtDay(sessions[0].createdAt)}</span>
        {n > 1 && <span>{fmtDay(sessions[n - 1].createdAt)}</span>}
      </div>
    </div>
  );
}

/* ---------- Subject bars ---------- */

export function SubjectBars({
  rows,
}: {
  rows: {
    key: string;
    mode: string;
    subject: string;
    avg: number;
    count: number;
  }[];
}) {
  return (
    <ul className="space-y-5">
      {rows.map((r, i) => {
        const band = scoreBand(r.avg);
        const st = subjectStyle(r.subject);
        return (
          <li key={r.key}>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <span className="min-w-0">
                <span className="flex items-center gap-2 font-medium">
                  <st.icon
                    className={cn("h-4 w-4 shrink-0", st.text)}
                    aria-hidden
                  />
                  {r.subject}
                </span>
                <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  {MODE_LABELS[r.mode] || r.mode} · {r.count} paper
                  {r.count === 1 ? "" : "s"}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="font-display text-2xl font-semibold tabular-nums">
                  {Math.round(r.avg)}%
                </span>
                <span
                  className={cn("block text-[11px] font-medium", band.text)}
                >
                  {band.word}
                </span>
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-foreground/[0.07]">
              <div
                className={cn("sub-bar h-full rounded-full", band.bar)}
                style={{
                  ["--w" as string]: r.avg / 100,
                  ["--d" as string]: i * 90,
                }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- Marked paper sheet ---------- */

const TILTS = [-1.2, 0.8, -0.4, 1.1, -0.9, 0.5];

export function PaperSheet({ s, i }: { s: HistorySession; i: number }) {
  const r = s.result;
  const band = r ? scoreBand(r.percentage) : null;
  return (
    <Link
      href={`/results?sessionId=${s.id}`}
      data-cursor="Open"
      className="sheet group block rounded-[6px] p-5 pl-14 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{ ["--r" as string]: `${TILTS[i % TILTS.length]}deg` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="muted font-mono text-[10px] uppercase tracking-[0.14em]">
            {MODE_LABELS[s.mode] || s.mode}
            {s.quick ? " · Quick 10" : ""}
          </p>
          <p className="mt-1 truncate text-lg font-semibold leading-tight">
            {s.subject}
          </p>
        </div>
        <ArrowUpRight
          className="muted h-4 w-4 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          aria-hidden
        />
      </div>

      <div className="relative mt-6 flex items-end justify-between gap-3">
        {r ? (
          <span className="pen relative inline-block px-3 py-1">
            <span className="font-serif-i text-[2.6rem] leading-none">
              {r.marksObtained}
              <span className="text-2xl">/{s.totalMarks}</span>
            </span>
            <svg
              className="pen-ring pointer-events-none absolute -inset-x-2 -inset-y-2 h-[calc(100%+1rem)] w-[calc(100%+1rem)]"
              viewBox="0 0 120 60"
              preserveAspectRatio="none"
              aria-hidden
              style={{ ["--d" as string]: i * 120 }}
            >
              <path
                d="M98,10 C80,2 30,2 12,14 C-2,26 6,50 40,55 C70,59 112,52 116,32 C119,18 104,8 84,6"
                pathLength={1}
                fill="none"
                stroke="hsl(4 74% 48%)"
                strokeWidth="2"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </span>
        ) : (
          <span className="muted text-sm capitalize">
            {s.status.replace(/_/g, " ")}
          </span>
        )}
        {r && (
          <span className="text-right">
            <span className="xp-mark px-1 font-mono text-xs font-medium">
              +{xpForExam(r.percentage)} XP
            </span>
            <span
              className={cn(
                "mt-1 block text-xs font-medium",
                band?.key === "low" ? "pen" : "muted",
              )}
            >
              {Math.round(r.percentage)}% · {band?.word}
            </span>
          </span>
        )}
      </div>

      <p className="muted mt-5 border-t border-dashed border-[hsl(45_12%_80%)] pt-3 font-mono text-[10px] uppercase tracking-[0.14em]">
        {new Date(s.createdAt).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}
        {s.onDevice ? " · this device" : ""}
      </p>
    </Link>
  );
}

/* ---------- Badge stamps ---------- */

export function BadgeStamps({ badges }: { badges: Badge[] }) {
  return (
    <ul className="grid grid-cols-3 gap-x-3 gap-y-8 sm:grid-cols-5 lg:grid-cols-9">
      {badges.map((b, i) => {
        const Icon = b.earned ? BADGE_LOOK[b.key].icon : Lock;
        return (
          <li
            key={b.key}
            className="stamp-badge flex flex-col items-center text-center"
            data-earned={b.earned}
            title={`${b.name}: ${b.how}`}
          >
            <span
              className={cn(
                "stamp-ring relative grid h-20 w-20 place-items-center rounded-full",
                b.earned && "stamp-thump",
              )}
              style={{ ["--d" as string]: i * 110 }}
            >
              <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden />
            </span>
            <span className="mt-3 text-sm font-medium leading-tight">
              {b.name}
            </span>
            <span className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
              {b.earned ? "Earned" : b.progress}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- Blank answer sheet (nothing taken yet) ---------- */

export function BlankSheet() {
  const hint = new Set([2, 9, 15, 20]);
  return (
    <div className="blank-sheet rounded-[6px] p-6 sm:p-8" aria-hidden>
      <div className="flex items-baseline justify-between border-b border-[hsl(45_12%_80%)] pb-3">
        <span className="font-mono text-[11px] uppercase tracking-[0.16em]">
          Answer sheet
        </span>
        <span className="font-mono text-[11px] text-[hsl(222_10%_38%)]">
          Paper 01
        </span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 font-mono text-[11px] text-[hsl(222_10%_38%)]">
        <span>
          Name{" "}
          <span className="inline-block w-20 border-b border-[hsl(45_12%_70%)] sm:w-28" />
        </span>
        <span>
          Score{" "}
          <span className="inline-block w-12 border-b border-[hsl(45_12%_70%)]" />{" "}
          /100
        </span>
      </div>
      <ol className="mt-6 grid gap-x-8 gap-y-2.5 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-5">
        {Array.from({ length: 10 }, (_, q) => (
          <li
            key={q}
            className={cn(
              "flex items-center gap-3",
              q >= 6 && "hidden sm:flex",
            )}
          >
            <span className="w-5 text-right font-mono text-[11px] text-[hsl(222_10%_38%)]">
              {q + 1}
            </span>
            {["A", "B", "C", "D"].map((o, k) => (
              <span
                key={o}
                className={cn("bub", hint.has(q * 4 + k) && "bub-hint")}
                style={
                  hint.has(q * 4 + k)
                    ? { animationDelay: `${(q * 4 + k) * 90}ms` }
                    : undefined
                }
              />
            ))}
          </li>
        ))}
      </ol>
    </div>
  );
}
