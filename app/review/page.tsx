"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { SiteHeader } from "@/components/brand/site-header";
import { subjectStyle } from "@/lib/subject-colors";
import { AlertCircle, CheckCircle2, Eye, Loader2, NotebookPen, PartyPopper, Zap } from "lucide-react";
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

// Soft tints so rating feels like a choice, not an alarm. The word and hint carry the meaning.
const RATINGS: { rating: Rating; label: string; hint: string; tone: string }[] = [
  { rating: "again", label: "Again", hint: "Forgot", tone: "border-tone-coral-border bg-tone-coral-soft text-tone-coral-fg hover:bg-tone-coral-soft/70" },
  { rating: "hard", label: "Hard", hint: "Barely", tone: "border-tone-amber-border bg-tone-amber-soft text-tone-amber-fg hover:bg-tone-amber-soft/70" },
  { rating: "good", label: "Good", hint: "Got it", tone: "border-tone-green-border bg-tone-green-soft text-tone-green-fg hover:bg-tone-green-soft/70" },
  { rating: "easy", label: "Easy", hint: "Instantly", tone: "border-tone-sky-border bg-tone-sky-soft text-tone-sky-fg hover:bg-tone-sky-soft/70" },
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
    <div className="min-h-screen">
      <SiteHeader sticky={false}>
        <Link href="/dashboard">
          <Button variant="ghost" size="sm" className="h-10">My level</Button>
        </Link>
      </SiteHeader>

      <main className="container mx-auto max-w-2xl px-4 py-8">
        <div className="mb-6 flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-tone-lemon text-ink shadow-[0_3px_0_hsl(var(--lemon-fg)/0.5)]">
            <NotebookPen className="h-6 w-6" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="mb-1 text-3xl font-extrabold">Mistake notebook</h1>
            <p className="text-muted-foreground">Answer in your head first. Then show the answer and say how well you knew it.</p>
          </div>
        </div>

        {error && (
          <p role="alert" className="mb-4 flex items-center gap-2 rounded-2xl border border-tone-coral-border bg-tone-coral-soft p-3 text-sm text-tone-coral-fg">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
            {error}
          </p>
        )}
        {!cards && !error && (
          <p className="flex items-center gap-2 text-muted-foreground" aria-live="polite">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading…
          </p>
        )}

        {cards && cards.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 p-8 text-center text-muted-foreground">
              <CheckCircle2 className="h-8 w-8 text-tone-green" aria-hidden />
              Nothing due today. Mistakes from your next exam will show up here.
            </CardContent>
          </Card>
        )}

        {done && cards.length > 0 && (
          <Card>
            <CardContent className="p-8 text-center space-y-3">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-tone-green text-ink shadow-[0_4px_0_hsl(var(--green-fg))]">
                <PartyPopper className="h-8 w-8" aria-hidden />
              </span>
              <p className="font-display text-2xl font-extrabold">Done for today</p>
              <p className="text-muted-foreground">Each card comes back right before you&apos;d forget it.</p>
              <Link href="/dashboard"><Button size="lg" className="px-6">Back to my level</Button></Link>
            </CardContent>
          </Card>
        )}

        {card && !done && (
          <>
            <div className="mb-4 flex items-center gap-3">
              <Progress value={(index / cards!.length) * 100} className="h-3" indicatorClassName="bg-tone-lemon" aria-label="Review progress" />
              <AnimatePresence mode="popLayout">
                {combo >= 2 && (
                  <motion.span
                    key={combo}
                    initial={{ scale: 0.4, rotate: -12, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 400, damping: 14 }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-tone-pink px-3 py-1 text-sm font-extrabold text-ink"
                  >
                    <Zap className="h-4 w-4 fill-current" aria-hidden />
                    {combo} in a row
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            <div className="relative">
            <span aria-hidden className="absolute inset-x-6 -bottom-3 top-3 rotate-[2deg] rounded-[1.75rem] bg-tone-sky-soft shadow-soft" />
            <span aria-hidden className="absolute inset-x-3 -bottom-1.5 top-1.5 rotate-[-1.5deg] rounded-[1.75rem] bg-tone-pink-soft shadow-soft" />
            <motion.div key={`${card.id}-${index}`} initial={{ opacity: 0, y: 30, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: "spring", stiffness: 220, damping: 20 }}>
            <Card className="relative overflow-hidden shadow-lift">
              {/* Flashcard: a coloured edge for the subject and a ruled "index card" header. */}
              <span aria-hidden className={`absolute inset-x-0 top-0 h-2 ${st.bar}`} />
              <CardContent className="p-5 pt-6 sm:p-7 sm:pt-8 space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${st.chip}`}>
                    <st.icon className="h-3.5 w-3.5" aria-hidden />
                    {st.label}
                  </span>
                  <Badge variant="outline" className="rounded-full font-medium">{card.chapterName}</Badge>
                  {card.lapses > 0 && (
                    <Badge variant="outline" className="rounded-full border-tone-coral-border bg-tone-coral-soft font-medium text-tone-coral-fg">
                      forgot {card.lapses}×
                    </Badge>
                  )}
                </div>
                <p className="whitespace-pre-wrap text-xl font-semibold leading-relaxed">{card.questionText}</p>
                {Array.isArray(card.options) && (
                  <ul className="grid gap-2 text-sm sm:grid-cols-2">
                    {card.options.map((o) => <li key={o} className="rounded-2xl border bg-background/60 px-3 py-2">{o}</li>)}
                  </ul>
                )}
                {revealed ? (
                  <motion.div initial={{ opacity: 0, rotateX: -60, y: -8 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} transition={{ type: "spring", stiffness: 200, damping: 18 }} className="space-y-3 border-t-2 border-dashed pt-5 [transform-origin:top]">
                    <div className="rounded-2xl border border-tone-green-border bg-tone-green-soft p-3">
                      <p className="text-xs text-tone-green-fg font-semibold mb-1">Answer</p>
                      <p className="text-sm whitespace-pre-wrap">{card.correctAnswer}</p>
                    </div>
                    {card.solution && (
                      <div className="rounded-2xl bg-muted p-3">
                        <p className="text-xs text-muted-foreground font-medium mb-1">Solution</p>
                        <p className="text-sm whitespace-pre-wrap">{card.solution}</p>
                      </div>
                    )}
                    <p className="pt-1 text-xs font-medium text-muted-foreground">How well did you remember it?</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {RATINGS.map((r) => (
                        <Button key={r.rating} variant="outline" disabled={saving} onClick={() => rate(r.rating)} className={`h-auto min-h-16 flex-col gap-0 rounded-2xl border-2 py-2 ${r.tone}`}>
                          <span className="font-display text-base font-extrabold">{r.label}</span>
                          <span className="text-xs font-semibold opacity-90">{r.hint}</span>
                        </Button>
                      ))}
                    </div>
                  </motion.div>
                ) : (
                  <Button size="lg" className="h-14 w-full text-base" onClick={() => setRevealed(true)}>
                    <Eye aria-hidden />
                    Show answer
                  </Button>
                )}
              </CardContent>
            </Card>
            </motion.div>
            </div>
            <p className="mt-8 text-center text-sm font-semibold text-muted-foreground">Card {index + 1} of {cards!.length}</p>
          </>
        )}
      </main>
    </div>
  );
}
