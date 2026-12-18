"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { InkProgress } from "@/components/paper/kit";
import "@/components/paper/paper.css";
import { useExamStore } from "@/lib/store/exam-store";
import type { ExamMode } from "@/lib/syllabus";
import { ScoreRing } from "@/components/brand/score-ring";
import { scoreBand } from "@/lib/score-band";
import { MODE_LABELS, subjectStyle } from "@/lib/subject-colors";
import { NotebookPen, Target, Zap } from "lucide-react";
import { device } from "@/lib/device/store";
import { practiceSets, weakTopics } from "@/lib/insights";

type Topic = { mode: string; subject: string; chapter: string; accuracy: number; total: number };
type PracticeSet = { mode: string; subject: string; chapters: string[] };

/** Dashboard cards: today's flashcards (mistake notebook) and weakest chapters with one-click practice. */
export function StudyPanel() {
  const router = useRouter();
  const [review, setReview] = useState<{ dueCount: number; total: number } | null>(null);
  const [insights, setInsights] = useState<{ topics: Topic[]; practice: PracticeSet[] } | null>(null);

  useEffect(() => {
    // Server data (when its database works) plus flashcards and results kept on this device.
    const get = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const localCards = device.cards();
    const localDue = device.dueCards().length;
    get("/api/review").then((server: { dueCount: number; total: number } | null) =>
      setReview({ dueCount: (server?.dueCount ?? 0) + localDue, total: (server?.total ?? 0) + localCards.length }),
    );
    const rows = device
      .sessions()
      .filter((x) => x.result)
      .map((x) => ({ mode: x.mode, subject: x.subject, chapterBreakdown: x.result!.chapterBreakdown }));
    const localTopics = weakTopics(rows);
    get("/api/insights").then((server: { topics: Topic[]; practice: PracticeSet[] } | null) => {
      const topics = [...(server?.topics ?? []), ...localTopics.map((t) => ({ mode: t.mode, subject: t.subject, chapter: t.chapter, accuracy: t.accuracy, total: t.total }))]
        .sort((a, b) => a.accuracy - b.accuracy)
        .slice(0, 6);
      setInsights({ topics, practice: practiceSets(topics.map((t) => ({ ...t, obtained: 0, attempts: 1 }))) });
    });
  }, []);

  function practice(set: PracticeSet) {
    const store = useExamStore.getState();
    store.setMode(set.mode as ExamMode); // resets subject + chapters, so set them after
    store.setSubject(set.subject);
    store.setChapters(set.chapters);
    router.push("/setup?practice=1");
  }

  if (!review && !insights) return null;

  return (
    <div className="grid gap-px overflow-hidden rounded-2xl border pp-hair bg-foreground/10 lg:grid-cols-2">
      <div className="flex flex-col bg-background p-6 sm:p-8">
        <PanelHead icon={NotebookPen} title="Mistake notebook" />
        {review && review.total > 0 ? (
          <div className="mt-8 flex flex-1 flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-8">
            {/* Ring: share of saved cards that are due today. */}
            <ScoreRing
              value={(review.dueCount / review.total) * 100}
              size={132}
              stroke={6}
              color="hsl(var(--marker))"
              label={<span className="text-4xl font-semibold tracking-[-0.04em]">{review.dueCount}</span>}
              sublabel="due today"
            />
            <div className="space-y-3 text-center sm:text-left">
              <p className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">{review.dueCount}</span> card{review.dueCount === 1 ? "" : "s"} due today ·{" "}
                {review.total} saved from your mistakes
              </p>
              <p className="font-serif-i text-lg">Five minutes a day is enough.</p>
              <Button asChild={review.dueCount > 0} className="h-11 px-6" disabled={review.dueCount === 0}>
                {review.dueCount > 0 ? <Link href="/review">Review now</Link> : <span>All done for today</span>}
              </Button>
            </div>
          </div>
        ) : (
          <NotebookEmpty />
        )}
      </div>

      <div className="flex flex-col bg-background p-6 sm:p-8">
        <PanelHead icon={Target} title="Weak topics" />
        {insights && insights.topics.length > 0 ? (
          <div className="mt-8 flex flex-1 flex-col">
            <ul className="space-y-5">
              {insights.topics.slice(0, 4).map((t) => {
                const pct = Math.round(t.accuracy * 100);
                const band = scoreBand(pct);
                const st = subjectStyle(t.subject);
                return (
                  <li key={`${t.mode}-${t.subject}-${t.chapter}`}>
                    <div className="mb-2 flex justify-between text-sm">
                      <span className="flex min-w-0 items-center gap-2 pr-2">
                        <st.icon className={`h-3.5 w-3.5 shrink-0 ${st.text}`} aria-label={st.label} />
                        <span className="truncate">{t.chapter}</span>
                      </span>
                      <span className={`shrink-0 font-mono text-xs tabular-nums ${band.text}`}>{pct}%</span>
                    </div>
                    <InkProgress pct={t.accuracy * 100} thin label={`${t.chapter} accuracy`} />
                  </li>
                );
              })}
            </ul>
            <div className="mt-auto flex flex-wrap gap-2 pt-7">
              {insights.practice.map((set) => (
                <Button key={`${set.mode}-${set.subject}`} size="sm" variant="outline" className="h-10" onClick={() => practice(set)}>
                  Practise weak {set.subject} topics
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{MODE_LABELS[set.mode] ?? set.mode}</span>
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-8 flex flex-1 flex-col justify-between gap-6">
            <ul className="space-y-4" aria-hidden>
              {[62, 44, 78].map((w, k) => (
                <li key={k}>
                  <div className="mb-2 h-2 rounded-full bg-foreground/[0.07]" style={{ width: `${30 + k * 12}%` }} />
                  <div className="h-[3px] rounded-full bg-foreground/[0.07]">
                    <div className="h-full rounded-full bg-foreground/15" style={{ width: `${w}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted-foreground">Take a couple of exams and your weakest chapters will show up here, with a one-click practice paper.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function PanelHead({ icon: Icon, title }: { icon: React.ComponentType<{ className?: string }>; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-10 w-10 place-items-center rounded-full border pp-hair">
        <Icon className="h-[18px] w-[18px] text-primary" aria-hidden />
      </span>
      <h3 className="text-xl font-semibold tracking-[-0.02em]">{title}</h3>
    </div>
  );
}

/** No flashcards yet: a blank index card on its stack, and the three steps that will fill it. */
function NotebookEmpty() {
  const steps = ["Get a question wrong in any paper", "It's saved here as a flashcard", "It comes back just before you'd forget it"];
  return (
    <div className="mt-8 grid flex-1 items-center gap-8 sm:grid-cols-[minmax(0,15rem)_1fr]">
      <div className="relative mx-auto w-full max-w-[15rem]" aria-hidden>
        <span className="index-under absolute inset-x-4 -bottom-2.5 top-2.5 rotate-[3deg] rounded-xl" />
        <span className="index-under absolute inset-x-2 -bottom-1 top-1 rotate-[-2deg] rounded-xl opacity-90" />
        <div className="index-card relative rounded-xl px-4 pb-5 [background-position:0_0,0_4.5rem]">
          <p className="flex h-[4.5rem] items-center font-mono text-[10px] uppercase tracking-[0.16em] muted">Card 01 · empty</p>
          <p className="pt-3 font-serif-i text-xl leading-[32px]">Your first wrong answer lands here.</p>
          <p className="h-8" />
        </div>
      </div>
      <div>
        <ol className="space-y-3">
          {steps.map((t, i) => (
            <li key={t} className="flex gap-3 text-sm">
              <span className="font-mono text-xs text-primary">0{i + 1}</span>
              <span className="text-muted-foreground">{t}</span>
            </li>
          ))}
        </ol>
        <Button asChild variant="outline" className="mt-6 h-11 px-5">
          <Link href="/setup?quick=1">
            <Zap aria-hidden />
            Try Quick 10
          </Link>
        </Button>
      </div>
    </div>
  );
}
