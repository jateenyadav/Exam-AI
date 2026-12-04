"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useExamStore } from "@/lib/store/exam-store";
import type { ExamMode } from "@/lib/syllabus";
import { ScoreRing } from "@/components/brand/score-ring";
import { scoreBand } from "@/lib/score-band";
import { subjectStyle } from "@/lib/subject-colors";
import { NotebookPen, Target } from "lucide-react";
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
    <div className="mb-6 grid gap-4 md:grid-cols-2">
      <Card className="lift flex flex-col">
        <CardHeader className="flex-row items-center gap-3 space-y-0">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-tone-lemon text-ink shadow-[inset_0_2px_0_hsl(0_0%_100%/0.35)]">
            <NotebookPen className="h-[18px] w-[18px]" aria-hidden />
          </span>
          <CardTitle className="text-xl">Mistake notebook</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-1 items-center">
          {review && review.total > 0 ? (
            <div className="flex w-full flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-6">
              {/* Ring: share of saved cards that are due today. */}
              <ScoreRing
                value={(review.dueCount / review.total) * 100}
                size={124}
                stroke={11}
                color="hsl(var(--lemon))"
                label={<span className="text-3xl">{review.dueCount}</span>}
                sublabel="due today"
              />
              <div className="space-y-3 text-center sm:text-left">
                <p className="text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground">{review.dueCount}</span> card{review.dueCount === 1 ? "" : "s"} due today ·{" "}
                  {review.total} saved from your mistakes
                </p>
                <p className="text-xs text-muted-foreground">Five minutes a day is enough.</p>
                <Link href="/review" className="inline-block">
                  <Button className="h-11 px-6" disabled={review.dueCount === 0}>
                    {review.dueCount > 0 ? "Review now" : "All done for today"}
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Questions you get wrong are saved here as flashcards. They come back on a smart schedule until you know them.
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="lift">
        <CardHeader className="flex-row items-center gap-3 space-y-0">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-tone-coral text-ink shadow-[inset_0_2px_0_hsl(0_0%_100%/0.35)]">
            <Target className="h-[18px] w-[18px]" aria-hidden />
          </span>
          <CardTitle className="text-xl">Weak topics</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {insights && insights.topics.length > 0 ? (
            <>
              {insights.topics.slice(0, 4).map((t) => {
                const pct = Math.round(t.accuracy * 100);
                const band = scoreBand(pct);
                const st = subjectStyle(t.subject);
                return (
                  <div key={`${t.mode}-${t.subject}-${t.chapter}`}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="flex min-w-0 items-center gap-1.5 pr-2 font-medium">
                        <st.icon className={`h-3.5 w-3.5 shrink-0 ${st.text}`} aria-label={st.label} />
                        <span className="truncate">{t.chapter}</span>
                      </span>
                      <span className={`shrink-0 font-medium ${band.text}`}>{pct}%</span>
                    </div>
                    <Progress value={t.accuracy * 100} className="h-2.5" indicatorClassName={band.bar} />
                  </div>
                );
              })}
              <div className="flex flex-wrap gap-2 pt-1">
                {insights.practice.map((set) => (
                  <Button key={`${set.mode}-${set.subject}`} size="sm" variant="outline" className="h-10" onClick={() => practice(set)}>
                    Practise weak {set.subject} topics
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Take a couple of exams and your weakest chapters will show up here, with a one-click practice paper.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
