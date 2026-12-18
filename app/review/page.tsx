"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AppBar, Eyebrow, InkProgress, WRAP } from "@/components/paper/kit";
import { cn } from "@/lib/utils";
import "@/components/paper/paper.css";
import { subjectStyle } from "@/lib/subject-colors";
import { AlertCircle, CheckCircle2, Eye, Loader2, PartyPopper, Zap } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { confettiBurst } from "@/components/clay/confetti";
import { device, isDeviceId } from "@/lib/device/store";

type ReviewCard = {
  id: string;
  subject: string;
  chapterName: string;
  questionText: string;
  options: string[] | null;
  correctAnswer: string;
  solution: string;
  lapses: number;
};
type Rating = "again" | "hard" | "good" | "easy";

// Each rating fills its bubble with its own ink on hover. The word and hint carry the meaning.
const RATINGS: { rating: Rating; label: string; hint: string; ink: string }[] = [
  { rating: "again", label: "Again", hint: "Forgot", ink: "hsl(4 74% 46%)" },
  { rating: "hard", label: "Hard", hint: "Barely", ink: "hsl(32 85% 40%)" },
  { rating: "good", label: "Good", hint: "Got it", ink: "hsl(152 55% 30%)" },
  { rating: "easy", label: "Easy", hint: "Instantly", ink: "hsl(214 80% 42%)" },
];

/** Mistake notebook review: flip a card, rate your recall, SM-2 schedules the next review. */
export default function ReviewPage() {
  const [cards, setCards] = useState<ReviewCard[] | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Cards remembered in a row ("Good" or "Easy"); "Again" or "Hard" resets it.
  const [combo, setCombo] = useState(0);

  useEffect(() => {
    // Cards from the server (when its database works) plus cards kept on this device.
    const local: ReviewCard[] = device.dueCards().map((c) => ({ id: c.id, subject: c.subject, chapterName: c.chapterName, questionText: c.questionText, options: c.options, correctAnswer: c.correctAnswer, solution: c.solution, lapses: c.lapses }));
    fetch("/api/review")
      .then((r) => (r.ok ? r.json() : { cards: [] }))
      .catch(() => ({ cards: [] }))
      .then((d: { cards?: ReviewCard[] }) => setCards([...(d.cards ?? []), ...local]));
  }, []);

  async function rate(rating: Rating) {
    if (!cards) return;
    setSaving(true);
    const cardId = cards[index].id;
    let ok = true;
    if (isDeviceId(cardId)) device.rateCard(cardId, rating);
    else {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardId, rating }),
      }).catch(() => null);
      ok = Boolean(res?.ok);
    }
    setSaving(false);
    if (!ok) {
      setError("Couldn't save that rating — check your connection and try again.");
      return;
    }
    setError(null);
    // "Again" puts the card back at the end of today's session.
    const nextCards = rating === "again" ? [...cards, cards[index]] : cards;
    if (rating === "again") setCards(nextCards);
    setCombo((c) => (rating === "good" || rating === "easy" ? c + 1 : 0));
    if (index + 1 >= nextCards.length) setTimeout(() => confettiBurst(), 250);
    setIndex(index + 1);
    setRevealed(false);
  }

  const card = cards?.[index];
  const done = cards && index >= cards.length;
  const st = subjectStyle(card?.subject ?? "");

  return (
    <div className="flex min-h-[100svh] flex-col">
      <AppBar>
        <Button asChild variant="ghost" size="sm" className="h-10">
          <Link href="/dashboard">My level</Link>
        </Button>
      </AppBar>

      <main className="pp-band flex-1">
        <div className={cn(WRAP, "max-w-[760px] py-12 sm:py-16")}>
          <div className="pp-rise">
            <Eyebrow>Mistake notebook</Eyebrow>
            <h1 className="mt-4 text-[clamp(2.5rem,8vw,4.25rem)] font-semibold leading-[0.95] tracking-[-0.045em]">
              Again, <span className="font-serif-i font-normal">from memory.</span>
            </h1>
            <p className="mt-4 max-w-lg text-muted-foreground">Answer in your head first. Then show the answer and say how well you knew it.</p>
          </div>

          {error && (
            <p role="alert" className="mt-8 flex items-center gap-2 rounded-xl border border-[hsl(var(--pen)/0.5)] bg-[hsl(var(--pen)/0.07)] p-3 text-sm">
              <AlertCircle className="h-4 w-4 shrink-0 pen-ink" aria-hidden />
              {error}
            </p>
          )}
          {!cards && !error && (
            <p className="mt-10 flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground" aria-live="polite">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading…
            </p>
          )}

          {cards && cards.length === 0 && (
            <div className="pp-rise mt-10" style={{ ["--d" as string]: 120 }}>
              <div className="index-card rounded-2xl px-6 pb-10 sm:px-10">
                <div className="flex h-[4.5rem] items-center">
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] muted">Due today</span>
                </div>
                <div className="flex items-start gap-4 pt-6">
                  <CheckCircle2 className="mt-1 h-6 w-6 shrink-0 text-[hsl(152_55%_32%)]" aria-hidden />
                  <p className="font-serif-i text-2xl leading-snug">Nothing due today. Mistakes from your next exam will show up here.</p>
                </div>
              </div>
            </div>
          )}

          {done && cards.length > 0 && (
            <div className="pp-rise mt-10 text-center">
              <span className="pp-stamp" style={{ ["--d" as string]: 200 }}>
                <PartyPopper className="h-3.5 w-3.5" aria-hidden />
                Done for today
              </span>
              <p className="mt-6 text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">
                That&apos;s the <span className="font-serif-i font-normal">whole stack.</span>
              </p>
              <p className="mt-3 text-muted-foreground">Each card comes back right before you&apos;d forget it.</p>
              <Button asChild size="lg" className="mt-8 px-7">
                <Link href="/dashboard">Back to my level</Link>
              </Button>
            </div>
          )}

          {card && !done && (
            <div className="mt-10">
              <div className="mb-5 flex items-center gap-4">
                <InkProgress pct={(index / cards!.length) * 100} label="Review progress" className="flex-1" />
                <AnimatePresence mode="popLayout">
                  {combo >= 2 && (
                    <motion.span
                      key={combo}
                      initial={{ scale: 0.4, rotate: -12, opacity: 0 }}
                      animate={{ scale: 1, rotate: -2, opacity: 1 }}
                      exit={{ scale: 0.6, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 400, damping: 14 }}
                      className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold"
                    >
                      <span className="hl inline-flex items-center gap-1 px-1" data-seen="true">
                        <Zap className="h-4 w-4 fill-current" aria-hidden />
                        {combo} in a row
                      </span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>

              <div className="relative">
                <span aria-hidden className="index-under absolute inset-x-6 -bottom-3 top-3 rotate-[2deg] rounded-2xl" />
                <span aria-hidden className="index-under absolute inset-x-3 -bottom-1.5 top-1.5 rotate-[-1.2deg] rounded-2xl opacity-90" />
                <motion.div key={`${card.id}-${index}`} initial={{ opacity: 0, y: 36, rotate: -3 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: "spring", stiffness: 220, damping: 22 }}>
                  <article className="index-card relative overflow-hidden rounded-2xl px-5 pb-6 sm:px-9 sm:pb-9">
                    {/* Header strip above the red rule: subject, chapter, how often it was forgotten. */}
                    <div className="flex min-h-[4.5rem] flex-wrap items-center gap-x-3 gap-y-1 py-3 font-mono text-[11px] uppercase tracking-[0.14em]">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <st.icon className="h-3.5 w-3.5" aria-hidden />
                        {st.label}
                      </span>
                      <span aria-hidden className="muted">/</span>
                      <span className="muted normal-case tracking-normal">{card.chapterName}</span>
                      {card.lapses > 0 && <span className="pen ml-auto font-semibold">forgot {card.lapses}×</span>}
                    </div>
                    <p className="whitespace-pre-wrap pt-6 text-xl font-medium leading-[32px] sm:text-[22px]">{card.questionText}</p>
                    {Array.isArray(card.options) && (
                      <ul className="mt-5 grid gap-2 text-[15px] sm:grid-cols-2">
                        {card.options.map((o) => (
                          <li key={o} className="rounded-lg bg-white/70 px-3 py-2 shadow-[0_0_0_1px_hsl(45_12%_80%)]">
                            {o}
                          </li>
                        ))}
                      </ul>
                    )}
                    {revealed ? (
                      <motion.div initial={{ opacity: 0, rotateX: -60, y: -8 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} transition={{ type: "spring", stiffness: 200, damping: 18 }} className="mt-6 space-y-4 border-t border-dashed border-[hsl(225_30%_10%/0.25)] pt-6 [transform-origin:top]">
                        <div>
                          <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[hsl(152_55%_30%)]">Answer</p>
                          <p className="whitespace-pre-wrap font-serif-i text-2xl leading-snug">{card.correctAnswer}</p>
                        </div>
                        {card.solution && (
                          <div className="rounded-lg bg-white/70 p-3.5 shadow-[0_0_0_1px_hsl(45_12%_80%)]">
                            <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.16em] muted">Solution</p>
                            <p className="whitespace-pre-wrap text-sm">{card.solution}</p>
                          </div>
                        )}
                        <p className="pt-2 font-mono text-[10px] uppercase tracking-[0.16em] muted">How well did you remember it?</p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {RATINGS.map((r, i) => (
                            <button
                              key={r.rating}
                              type="button"
                              disabled={saving}
                              onClick={() => rate(r.rating)}
                              className="rate-bub group flex min-h-16 items-center gap-3 rounded-xl bg-white/70 px-3 py-2.5 text-left shadow-[0_0_0_1px_hsl(45_12%_78%)] transition-[box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_0_1.5px_hsl(225_30%_10%)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(214_80%_45%)] disabled:opacity-50"
                              style={{ ["--c" as string]: r.ink }}
                            >
                              <span aria-hidden className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full font-mono text-[11px] shadow-[inset_0_0_0_1.5px_hsl(225_30%_10%/0.45)]">
                                <span className="absolute inset-0 scale-0 rounded-full bg-[var(--c)] transition-transform duration-300 group-hover:scale-100 group-focus-visible:scale-100" />
                                <span className="relative group-hover:text-white group-focus-visible:text-white">{i + 1}</span>
                              </span>
                              <span className="min-w-0">
                                <span className="block font-semibold">{r.label}</span>
                                <span className="block text-xs muted">{r.hint}</span>
                              </span>
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    ) : (
                      <Button size="lg" className="mt-8 h-14 w-full text-base" onClick={() => setRevealed(true)}>
                        <Eye aria-hidden />
                        Show answer
                      </Button>
                    )}
                  </article>
                </motion.div>
              </div>
              <p className="mt-10 text-center font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">
                Card {index + 1} of {cards!.length}
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
