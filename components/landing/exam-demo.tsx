"use client";

/**
 * A live ExamAce paper in an app window, drawn entirely from one number: progress 0..1.
 * The pinned story scrubs it with the scroll; on phones it plays by itself. At 1 everything is on screen,
 * which is also the reduced-motion state.
 *
 *   0.00  question on screen, clock running
 *   0.12  the pointer goes to option B and picks it
 *   0.30  Submit
 *   0.40  marked: red cross on B, green tick on C
 *   0.48  results slide up, the ring fills to 72, XP counts to 158
 *   0.66  the explanation types itself out
 */
const OPTIONS = [
  { k: "A", v: "10 m/s" },
  { k: "B", v: "14 m/s" },
  { k: "C", v: "20 m/s" },
  { k: "D", v: "40 m/s" },
];
const EXPLAIN = "You used v = gt with t = 1.4 s, but the fall takes t = √(2h/g) = 2 s. Quicker: v² = 2gh, so v = √(2 × 10 × 20) = 20 m/s.";
const ANSWERED = new Set([0, 1, 2, 3, 4, 5, 8, 9, 11, 13, 14]);
const FLAGGED = new Set([10]);

const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

export function ExamDemo({ progress, className }: { progress: number; className?: string }) {
  const p = clamp(progress);
  const seconds = 41 * 60 + 52 - Math.floor(p * 96);
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const picked = p >= 0.26;
  const marked = p >= 0.4;
  const toB = ease(seg(p, 0.1, 0.25));
  const toSubmit = ease(seg(p, 0.28, 0.36));
  const pressing = p >= 0.35 && p < 0.39;
  const tray = ease(seg(p, 0.46, 0.56));
  const ring = ease(seg(p, 0.5, 0.66));
  const score = Math.round(72 * ring);
  const xp = Math.round(158 * ring);
  const typed = Math.round(EXPLAIN.length * seg(p, 0.66, 0.95));
  const typing = typed > 0 && typed < EXPLAIN.length;
  const pointerOn = p > 0.08 && p < 0.42;

  // Pointer path in % of the paper card: from the bottom right to option B, then to Submit.
  const px = 92 - toB * 22 + toSubmit * 12;
  const py = 108 - toB * 62 + toSubmit * 46;

  const R = 34;
  const C = 2 * Math.PI * R;

  return (
    <div className={`app-frame relative overflow-hidden ${className ?? ""}`}>
      {/* Window bar */}
      <div className="flex items-center gap-3 border-b border-border/70 px-4 py-3 sm:px-5">
        <div className="hidden gap-1.5 sm:flex" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-foreground/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-foreground/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-foreground/15" />
        </div>
        <p className="min-w-0 truncate font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          JEE Main <span className="text-foreground/30">/</span> Physics <span className="text-foreground/30">/</span> Q 7 of 30
        </p>
        <div className="ml-auto flex items-center gap-2 rounded-full border border-border bg-background/60 px-3 py-1">
          <span className={`h-1.5 w-1.5 rounded-full ${marked ? "bg-foreground/30" : "animate-pulse bg-[hsl(var(--pen))]"}`} />
          <span className="tabular font-mono text-[13px] font-medium">{clock}</span>
        </div>
      </div>

      <div className="grid gap-4 p-3 sm:p-5 md:grid-cols-[148px_1fr]">
        {/* Question palette */}
        <div className="hidden md:block">
          <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Palette</p>
          <div className="grid grid-cols-5 gap-1.5">
            {Array.from({ length: 30 }, (_, i) => {
              const current = i === 6;
              const done = ANSWERED.has(i) || (current && picked);
              return (
                <span
                  key={i}
                  className={`flex aspect-square items-center justify-center rounded-md font-mono text-[10px] transition-colors duration-300 ${
                    current
                      ? marked
                        ? "bg-[hsl(var(--pen))] text-white"
                        : "bg-primary text-primary-foreground ring-2 ring-primary/30"
                      : FLAGGED.has(i)
                        ? "bg-[hsl(var(--marker))] text-[hsl(var(--ink))]"
                        : done
                          ? "bg-foreground/80 text-background"
                          : "bg-muted text-muted-foreground"
                  }`}
                >
                  {i + 1}
                </span>
              );
            })}
          </div>
          <div className="mt-4 space-y-1.5 font-mono text-[10px] text-muted-foreground">
            <p className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-sm bg-foreground/80" />
              Answered 12
            </p>
            <p className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-sm bg-[hsl(var(--marker))]" />
              For review 1
            </p>
          </div>
        </div>

        {/* The question, on paper */}
        <div className="paper relative rounded-2xl p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] paper-muted">Question 7 · Kinematics</span>
            <span className="rounded-full bg-[hsl(225_30%_10%/0.06)] px-2.5 py-0.5 font-mono text-[11px] font-medium">+4 / −1</span>
          </div>
          <p className="mt-3 text-[15px] font-medium leading-snug sm:text-[17px]">
            A ball is dropped from rest from a height of 20 m. Taking g = 10 m/s², how fast is it moving just before it hits the ground?
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {OPTIONS.map((o) => {
              const state = marked ? (o.k === "B" ? "wrong" : o.k === "C" ? "right" : "") : picked && o.k === "B" ? "picked" : "";
              return (
                <div
                  key={o.k}
                  data-state={state}
                  className="opt relative flex items-center gap-3 rounded-xl bg-[hsl(225_30%_10%/0.04)] px-3 py-2.5"
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-semibold transition-colors ${
                      state === "picked" ? "border-[hsl(214_78%_46%)] bg-[hsl(214_78%_46%)] text-white" : "border-[hsl(225_30%_10%/0.25)]"
                    }`}
                  >
                    {o.k}
                  </span>
                  <span className="tabular text-[15px] font-medium">{o.v}</span>
                  {o.k === "B" && (
                    <svg
                      viewBox="0 0 40 40"
                      className="absolute right-2 top-1/2 h-8 w-8 -translate-y-1/2 text-[hsl(4_74%_50%)]"
                      aria-hidden
                    >
                      <path
                        pathLength={1}
                        data-on={marked}
                        className="pen-stroke"
                        d="M10 10 L30 30"
                        stroke="currentColor"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        fill="none"
                      />
                      <path
                        pathLength={1}
                        data-on={marked}
                        className="pen-stroke"
                        style={{ transitionDelay: "160ms" }}
                        d="M30 10 L10 30"
                        stroke="currentColor"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        fill="none"
                      />
                    </svg>
                  )}
                  {o.k === "C" && (
                    <svg
                      viewBox="0 0 40 40"
                      className="absolute right-2 top-1/2 h-8 w-8 -translate-y-1/2 text-[hsl(150_55%_34%)]"
                      aria-hidden
                    >
                      <path
                        pathLength={1}
                        data-on={marked}
                        className="pen-stroke"
                        style={{ transitionDelay: "300ms" }}
                        d="M8 21 L17 30 L33 10"
                        stroke="currentColor"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                      />
                    </svg>
                  )}
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="font-mono text-[11px] paper-muted">{picked ? "1 answer selected" : "Not answered yet"}</span>
            <span
              className={`rounded-full px-4 py-2 text-[13px] font-semibold transition-all duration-150 ${
                marked ? "bg-[hsl(225_30%_10%/0.08)] text-[hsl(225_30%_10%/0.45)]" : "bg-[hsl(225_30%_10%)] text-white"
              } ${pressing ? "scale-95" : ""}`}
            >
              {marked ? "Submitted" : "Submit paper"}
            </span>
          </div>

          {/* The student's pointer */}
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="pointer-events-none absolute h-6 w-6 drop-shadow-[0_4px_6px_rgba(0,0,0,0.35)] transition-opacity duration-300"
            style={{ left: `${px}%`, top: `${py}%`, opacity: pointerOn ? 1 : 0 }}
          >
            <path
              d="M4 2 L4 19 L8.5 15 L11.5 21.5 L14 20.4 L11 14 L17 14 Z"
              fill="#0b0d12"
              stroke="#fff"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Results tray: slides into the slot under the paper */}
        <div className="relative overflow-hidden rounded-2xl md:col-start-2">
          <div className="absolute inset-0 flex items-center justify-center rounded-2xl border border-dashed border-border font-mono text-[11px] text-muted-foreground">
            Marks appear here when you submit
          </div>
          <div
            className="relative rounded-2xl border border-border bg-muted/70 p-3 sm:p-4"
            style={{ transform: `translateY(${(1 - tray) * 105}%)`, opacity: tray > 0 ? 1 : 0 }}
          >
            <div className="flex gap-3 sm:gap-5">
              <div className="relative h-[76px] w-[76px] shrink-0 sm:h-[88px] sm:w-[88px]">
                <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90" aria-hidden>
                  <circle cx="40" cy="40" r={R} fill="none" stroke="hsl(var(--foreground) / 0.1)" strokeWidth="7" />
                  <circle
                    cx="40"
                    cy="40"
                    r={R}
                    fill="none"
                    stroke="hsl(var(--primary))"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={C}
                    strokeDashoffset={C * (1 - 0.72 * ring)}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="tabular font-display text-xl font-semibold leading-none sm:text-2xl">{score}</span>
                  <span className="font-mono text-[9px] text-muted-foreground">/ 100</span>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="text-sm font-semibold">Paper marked</p>
                  <span className="tabular rounded-full bg-[hsl(var(--marker))] px-2 py-0.5 font-mono text-[11px] font-semibold text-[hsl(var(--ink))]">
                    +{xp} XP
                  </span>
                </div>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[hsl(var(--pen))]">Q7 · Explain my mistake</p>
                <p
                  className={`mt-1 min-h-[3.9em] text-[12.5px] leading-snug text-muted-foreground sm:text-[13px] ${typing ? "caret" : ""}`}
                >
                  {EXPLAIN.slice(0, typed)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
