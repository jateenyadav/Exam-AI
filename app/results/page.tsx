"use client";

import "@/components/paper/paper.css";
import "@/components/dashboard/dashboard.css";
import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ScoreRing } from "@/components/brand/score-ring";
import { scoreBand } from "@/lib/score-band";
import { MODE_LABELS, subjectStyle } from "@/lib/subject-colors";
import { ArrowRight, Check, CheckCircle2, CircleDashed, CircleMinus, Flame, Lightbulb, Loader2, Mail, Plus, Printer, Share2, Smartphone, TrendingUp, XCircle } from "lucide-react";
import { progressionFor, xpForExam, type Badge as ProgressBadge, type FinishedExam, type Progression } from "@/lib/progress";
import { AppBar, Eyebrow, InkLoader, InkProgress, PenMark, PenRing, WRAP, type MarkKind } from "@/components/paper/kit";
import { useSeen } from "@/components/dashboard/use-seen";
import { cn } from "@/lib/utils";
import { CountUp } from "@/components/clay/count-up";
import { BADGE_LOOK } from "@/components/clay/badges";
import { confettiBurst } from "@/components/clay/confetti";
import { useToast } from "@/hooks/use-toast";
import Link from "next/link";
import { ExplainMistake } from "@/components/exam/explain-mistake";
import { device, isDeviceId, type DeviceSession } from "@/lib/device/store";
import { gradeDeviceSession, heldBack, regradeHeldBack } from "@/lib/device/grade";
import { finishedExams, loadHistory } from "@/lib/device/history";
import { loadPhotos } from "@/lib/photo-store";
import { clearPhotosKeepingHeldBack } from "@/lib/device/photos";

interface ResultData {
  totalMarks: number;
  marksObtained: number;
  percentage: number;
  sectionBreakdown: Record<string, { total: number; obtained: number }>;
  chapterBreakdown: Record<string, { total: number; obtained: number; questions?: number }>;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  estimatedGrade: string;
}

interface QuestionDetail {
  id: string;
  questionNumber: number;
  questionText: string;
  type: string;
  section: string;
  marks: number;
  chapterName: string;
  correctAnswer: string;
  solution: string;
  options: string[] | string | null;
}

interface AnswerDetail {
  questionId: string;
  answerText: string | null;
  answerImageUrl: string | null;
  isCorrect: boolean | null;
  marksAwarded: number | null;
  aiFeedback: string | null;
  modelAnswer: string | null;
}

function ResultsContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("sessionId");
  const { toast } = useToast();

  const [isEvaluating, setIsEvaluating] = useState(true);
  const [evalProgress, setEvalProgress] = useState(0);
  const [result, setResult] = useState<ResultData | null>(null);
  const [questions, setQuestions] = useState<QuestionDetail[]>([]);
  const [answers, setAnswers] = useState<AnswerDetail[]>([]);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [hasEmail, setHasEmail] = useState(false);
  const [sessionInfo, setSessionInfo] = useState<{ mode: string; subject: string; studentName: string; onDevice?: boolean; quick?: boolean } | null>(null);
  const [deviceSession, setDeviceSession] = useState<DeviceSession | null>(null);
  // Progress before and after this paper, from the student's whole history.
  const [reward, setReward] = useState<{ before: Progression; after: Progression; newBadges: ProgressBadge[] } | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    evaluateExam();
  }, [sessionId]);

  function postEvaluate() {
    return fetch("/api/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    });
  }

  async function evaluateExam() {
    setIsEvaluating(true);
    setEvalProgress(10);

    const progressInterval = setInterval(() => {
      setEvalProgress((p) => Math.min(p + 3, 85));
    }, 1500);

    try {
      if (isDeviceId(sessionId)) {
        // A paper kept on this device: mark it here (written answers via the AI endpoint).
        let local = device.session(sessionId!);
        if (!local) throw new Error("This paper isn't saved on this device.");
        if (!local.result) {
          clearInterval(progressInterval);
          local = await gradeDeviceSession(local, await loadPhotos(sessionId!), (d, t) => setEvalProgress(10 + Math.round((d / t) * 80)));
          // Keep the photos of answers that couldn't be marked yet, so they can be marked later.
          await clearPhotosKeepingHeldBack();
        }
        showDevice(local);
        setHasEmail(false);
        setEvalProgress(100);
        void loadReward(local.result!.percentage);
        return;
      }
      // 409 = another tab is already grading this exam — wait and retry.

      let evalRes = await postEvaluate();
      for (let attempt = 0; evalRes.status === 409 && attempt < 6; attempt++) {
        await new Promise((r) => setTimeout(r, 4000));
        evalRes = await postEvaluate();
      }

      clearInterval(progressInterval);
      setEvalProgress(90);

      if (!evalRes.ok) {
        const err = await evalRes.json().catch(() => ({}));
        throw new Error(err.error || "Evaluation failed");
      }
      const { result: evalResult } = await evalRes.json();

      const sessionRes = await fetch(`/api/exam-session?sessionId=${sessionId}`);
      if (!sessionRes.ok) throw new Error("Failed to fetch session");
      const { session } = await sessionRes.json();

      setResult({
        totalMarks: evalResult.totalMarks,
        marksObtained: evalResult.marksObtained,
        percentage: evalResult.percentage,
        sectionBreakdown: typeof evalResult.sectionBreakdown === "string"
          ? JSON.parse(evalResult.sectionBreakdown)
          : evalResult.sectionBreakdown,
        chapterBreakdown: typeof evalResult.chapterBreakdown === "string"
          ? JSON.parse(evalResult.chapterBreakdown)
          : evalResult.chapterBreakdown,
        strengths: evalResult.strengths || [],
        weaknesses: evalResult.weaknesses || [],
        recommendations: evalResult.recommendations || [],
        estimatedGrade: evalResult.estimatedGrade || "",
      });

      setQuestions(session.questions);
      setAnswers(session.answers);
      setSessionInfo({
        mode: session.mode,
        subject: session.subject,
        studentName: session.student.name,
      });
      const canEmail = Boolean(session.student.email || session.student.parentEmail);
      setHasEmail(canEmail);

      setEvalProgress(100);
      void loadReward(evalResult.percentage);

      // Auto-send the report only if the student gave an e-mail (otherwise it's a guaranteed 400).
      if (canEmail) sendEmail();
    } catch (error) {
      toast({
        title: "Evaluation Error",
        description: error instanceof Error ? error.message : "Failed to evaluate",
        variant: "destructive",
      });
    } finally {
      clearInterval(progressInterval);
      setIsEvaluating(false);
    }
  }

  function showDevice(local: DeviceSession) {
    setResult({ ...local.result! });
    setQuestions(local.questions.map((q) => ({ ...q, options: q.options ?? null })));
    setAnswers(local.graded.map((g) => ({ ...g, answerImageUrl: g.hasImage ? "photo" : null })));
    setSessionInfo({ mode: local.mode, subject: local.subject, studentName: device.profile()?.name || "You", onDevice: true, quick: local.quick });
    setDeviceSession(local);
  }

  const [regrading, setRegrading] = useState(false);
  async function markHeldBack() {
    if (!deviceSession) return;
    setRegrading(true);
    const updated = await regradeHeldBack(deviceSession, await loadPhotos(deviceSession.id));
    setRegrading(false);
    const left = heldBack(updated).length;
    await clearPhotosKeepingHeldBack();
    showDevice(updated);
    toast(left === 0 ? { title: "All answers marked", description: "Your score is updated." } : { title: "Still couldn't mark some answers", description: "Check your connection and try again.", variant: "destructive" });
  }

  async function loadReward(percentage: number) {
    try {
      const all: FinishedExam[] = finishedExams((await loadHistory()).sessions);
      if (!all.some((x) => x.id === sessionId)) all.push({ id: sessionId!, subject: "", mode: "", createdAt: new Date().toISOString(), percentage });
      const before = progressionFor(all.filter((x) => x.id !== sessionId));
      const after = progressionFor(all);
      const had = new Set(before.badges.filter((b) => b.earned).map((b) => b.key));
      const newBadges = after.badges.filter((b) => b.earned && !had.has(b.key));
      setReward({ before, after, newBadges });
      if (after.level.level > before.level.level || percentage >= 75 || newBadges.length > 0) {
        setTimeout(() => confettiBurst(window.innerWidth / 2, window.innerHeight * 0.3), 700);
      }
    } catch {
      /* the reward card is a bonus; results still show without it */
    }
  }

  async function sendEmail() {
    if (isSendingEmail || emailSent) return;
    setIsSendingEmail(true);
    try {
      const res = await fetch("/api/send-results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      const data = await res.json();
      if (data.success) setEmailSent(true);
      toast({
        title: data.success ? "Email Sent" : "Email Notice",
        description: data.message,
      });
    } catch {
      toast({ title: "Failed to send email", variant: "destructive" });
    } finally {
      setIsSendingEmail(false);
    }
  }

  if (isEvaluating) {
    return (
      <InkLoader
        eyebrow="The red pen"
        title={
          <>
            Marking <span className="font-serif-i font-normal">your paper</span>
          </>
        }
        message={evalProgress < 40 ? "Reading your answers and photos…" : evalProgress < 75 ? "Checking your working, step by step…" : "Adding up marks and XP…"}
        pct={evalProgress}
        label="Marking progress"
      />
    );
  }

  if (!result) {
    return (
      <div className="flex min-h-[100svh] flex-col">
        <AppBar />
        <div className="pp-band flex flex-1 items-center justify-center px-5 py-20">
          <div className="pp-rise max-w-md text-center">
            <Eyebrow>Results</Eyebrow>
            <p className="mt-4 text-4xl font-semibold tracking-[-0.04em]">
              No results <span className="font-serif-i font-normal">available</span>
            </p>
            <p className="mt-3 text-muted-foreground">This paper isn&apos;t marked here. Write a new one and the red pen gets to work.</p>
            <Button asChild size="lg" className="mt-8 px-7">
              <Link href="/setup">Start a new paper</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const modeLabels = MODE_LABELS;
  const band = scoreBand(result.percentage);
  const subject = sessionInfo ? subjectStyle(sessionInfo.subject) : null;
  const sections = Object.entries(result.sectionBreakdown);
  const chaptersDone = Object.entries(result.chapterBreakdown);
  const notes = [
    { key: "s", title: "Strengths", icon: CheckCircle2, items: result.strengths, mark: Check, tone: "text-[hsl(var(--success))]" },
    { key: "w", title: "To work on", icon: TrendingUp, items: result.weaknesses, mark: CircleMinus, tone: "pen-ink" },
    { key: "r", title: "Next steps", icon: Lightbulb, items: result.recommendations, mark: ArrowRight, tone: "text-primary" },
  ].filter((n) => n.items.length > 0);

  return (
    <div className="min-h-[100svh]">
      <AppBar className="no-print">
        <Button
          variant="ghost"
          size="sm"
          className="h-10"
          aria-label="Share my score"
          onClick={async () => {
            const what = `${sessionInfo ? `${modeLabels[sessionInfo.mode] || sessionInfo.mode} ${subject?.label ?? ""}`.trim() : "a"} paper`;
            const text = `I scored ${result.percentage.toFixed(0)}% (${result.marksObtained}/${result.totalMarks}) in a ${what} on ExamAce. Your turn:`;
            const url = window.location.origin;
            if (navigator.share) await navigator.share({ title: "My ExamAce score", text, url }).catch(() => null);
            else {
              await navigator.clipboard?.writeText(`${text} ${url}`).catch(() => null);
              toast({ title: "Copied", description: "Paste it anywhere to share your score." });
            }
          }}
        >
          <Share2 aria-hidden />
          <span className="hidden md:inline">Share</span>
        </Button>
        <Button variant="ghost" size="sm" className="h-10" onClick={() => window.print()} aria-label="Print / Save PDF">
          <Printer aria-hidden />
          <span className="hidden md:inline">Print / Save PDF</span>
        </Button>
        {hasEmail && (
          <Button
            variant="ghost"
            size="sm"
            className="h-10"
            onClick={sendEmail}
            disabled={isSendingEmail || emailSent}
            aria-label={emailSent ? "Email Sent" : isSendingEmail ? "Sending..." : "Resend Email"}
          >
            {emailSent ? <Check aria-hidden /> : isSendingEmail ? <Loader2 className="animate-spin" aria-hidden /> : <Mail aria-hidden />}
            <span className="hidden md:inline">{emailSent ? "Email Sent" : isSendingEmail ? "Sending..." : "Resend Email"}</span>
          </Button>
        )}
        <Button asChild size="sm" className="h-10 px-4">
          <Link href="/setup">
            <Plus className="hidden min-[400px]:block" aria-hidden />
            New paper
          </Link>
        </Button>
      </AppBar>

      {/* Score: the marks circled in red pen, and the ring from the marking screen sweeping to the score. */}
      <ScoreHero>
        <div className="min-w-0">
          <h1 className="sr-only">Your results</h1>
          <Eyebrow n="01">Marked</Eyebrow>
          {sessionInfo && (
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
              <span className="text-foreground">{sessionInfo.studentName}</span>
              <span aria-hidden className="h-1 w-1 rounded-full bg-foreground/25" />
              <span>
                {modeLabels[sessionInfo.mode] || sessionInfo.mode}
                {sessionInfo.quick ? " · Quick 10" : ""}
              </span>
              {subject && (
                <span className="inline-flex items-center gap-1.5 rounded-full border pp-hair px-2.5 py-0.5 text-xs">
                  <subject.icon className={cn("h-3.5 w-3.5", subject.text)} aria-hidden />
                  {subject.label}
                </span>
              )}
              {sessionInfo.onDevice && (
                <span className="inline-flex items-center gap-1.5 rounded-full border pp-hair px-2.5 py-0.5 text-xs" title="This paper is saved in this browser">
                  <Smartphone className="h-3.5 w-3.5" aria-hidden />
                  Saved on this device
                </span>
              )}
            </div>
          )}
          <p className="mt-8 sm:mt-10">
            <span className="sr-only">Marks: </span>
            <PenRing d={700} className="px-5 py-2 sm:px-7">
              <span className="font-display text-[clamp(4.25rem,15vw,9.5rem)] font-semibold leading-[0.85] tracking-[-0.06em] tabular-nums">
                <CountUp to={result.marksObtained} duration={1300} delay={200} />
                <span className="text-[0.42em] tracking-[-0.03em] text-muted-foreground">/{result.totalMarks}</span>
              </span>
            </PenRing>
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <span className="pp-stamp" style={{ ["--d" as string]: 1500 }}>
              {band.word}
            </span>
            {result.estimatedGrade && (
              <span className="rounded-full border pp-hair px-3 py-1 font-mono text-xs uppercase tracking-[0.12em] text-muted-foreground">
                Grade: <span className="text-foreground">{result.estimatedGrade}</span>
              </span>
            )}
          </div>
        </div>
        <div className="justify-self-center lg:justify-self-end">
          <ScoreRing
            value={result.percentage}
            size={208}
            stroke={4}
            label={<span className="text-5xl font-semibold tracking-[-0.05em]">{result.percentage.toFixed(1)}%</span>}
            sublabel="score"
          />
        </div>
      </ScoreHero>

      <div className={cn(WRAP, "max-w-[1180px]")}>
        {deviceSession && heldBack(deviceSession).length > 0 && (
          <div role="status" className="no-print mt-8 flex flex-col items-start gap-3 rounded-xl border border-[hsl(var(--marker)/0.55)] bg-[hsl(var(--marker)/0.08)] p-4 sm:flex-row sm:items-center">
            <p className="flex-1 text-sm">
              {heldBack(deviceSession).length} written answer{heldBack(deviceSession).length === 1 ? " wasn't" : "s weren't"} marked yet (offline or the AI was busy). Their marks aren&apos;t in your score.
            </p>
            <Button size="sm" onClick={markHeldBack} disabled={regrading}>
              {regrading ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {regrading ? "Marking…" : "Mark them now"}
            </Button>
          </div>
        )}

        {reward && <RewardCard gained={xpForExam(result.percentage)} {...reward} />}

        {/* Section and chapter breakdown */}
        <Seen as="section" className="border-t pp-hair py-14 sm:py-20">
          <Eyebrow n="03">Where the marks came from</Eyebrow>
          <div className="mt-8 grid gap-12 md:grid-cols-2 md:gap-16">
            <div>
              <h2 className="text-2xl font-semibold tracking-[-0.03em]">
                By <span className="font-serif-i font-normal">section</span>
              </h2>
              <ul className="mt-6 space-y-5">
                {sections.map(([section, data], i) => {
                  const pct = data.total > 0 ? (data.obtained / data.total) * 100 : 0;
                  return <BreakdownRow key={section} label={section.replace(/_/g, " ")} obtained={data.obtained} total={data.total} pct={pct} d={i * 90} capital />;
                })}
              </ul>
            </div>
            <div>
              <h2 className="text-2xl font-semibold tracking-[-0.03em]">
                By <span className="font-serif-i font-normal">chapter</span>
              </h2>
              <ul className="mt-6 max-h-80 space-y-4 overflow-y-auto pr-2">
                {chaptersDone.map(([chapter, data], i) => {
                  const pct = data.total > 0 ? (data.obtained / data.total) * 100 : 0;
                  return <BreakdownRow key={chapter} label={chapter} obtained={data.obtained} total={data.total} pct={pct} d={i * 60} small />;
                })}
              </ul>
            </div>
          </div>
        </Seen>

        {/* Strengths, Weaknesses, Recommendations */}
        {notes.length > 0 && (
          <Seen as="section" className="border-t pp-hair py-14 sm:py-20">
            <Eyebrow n="04">Notes in the margin</Eyebrow>
            <div className={cn("mt-8 grid gap-10 md:gap-0", notes.length === 3 ? "md:grid-cols-3" : notes.length === 2 ? "md:grid-cols-2" : "")}>
              {notes.map((n, i) => (
                <div key={n.key} className={cn("pp-in md:px-8 md:first:pl-0 md:last:pr-0", i > 0 && "md:border-l md:pp-hair")} style={{ ["--d" as string]: i * 120 }}>
                  <h3 className={cn("flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em]", n.tone)}>
                    <n.icon className="h-4 w-4" aria-hidden /> {n.title}
                  </h3>
                  <ul className="mt-5 space-y-3 text-[15px] leading-relaxed">
                    {n.items.map((s, k) => (
                      <li key={k} className="flex gap-2.5">
                        <n.mark className={cn("mt-1 h-4 w-4 shrink-0", n.tone)} aria-hidden />
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Seen>
        )}

        {/* Question-wise Analysis */}
        <section className="border-t pp-hair pt-14 sm:pt-20">
          <Eyebrow n="05">The red pen</Eyebrow>
          <h2 className="mt-4 text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">
            Question by <span className="font-serif-i font-normal">question</span>
          </h2>
          <div className="mt-10">
            {questions.map((q) => {
              const answer = answers.find((a) => a.questionId === q.id);
              const isCorrect = answer?.isCorrect;
              const awarded = answer?.marksAwarded ?? 0;
              const attempted = Boolean(answer?.answerText || answer?.answerImageUrl);
              // Status chip: icon + word, never colour alone.
              const status = isCorrect
                ? { word: "Correct", icon: CheckCircle2, chip: "text-[hsl(var(--success))] border-[hsl(var(--success)/0.45)]", mark: "right" as MarkKind }
                : awarded > 0
                  ? { word: "Partly correct", icon: CircleDashed, chip: "text-tone-amber-fg border-tone-amber-border", mark: "part" as MarkKind }
                  : attempted
                    ? { word: "Wrong", icon: XCircle, chip: "pen-ink border-[hsl(var(--pen)/0.45)]", mark: "wrong" as MarkKind }
                    : { word: "Not answered", icon: CircleMinus, chip: "text-muted-foreground pp-hair", mark: "blank" as MarkKind };

              return (
                <MarkedQuestion key={q.id} kind={status.mark} score={`${awarded}/${q.marks}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">Q{q.questionNumber}</span>
                    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em]", status.chip)}>
                      <status.icon className="h-3 w-3" aria-hidden />
                      {status.word}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      {awarded}/{q.marks} marks · {q.chapterName}
                    </span>
                  </div>

                  <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed sm:text-base">{q.questionText}</p>

                  {(() => {
                    const opts = Array.isArray(q.options) ? q.options : typeof q.options === "string" ? (() => { try { return JSON.parse(q.options as string) as string[]; } catch { return null; } })() : null;
                    if (!opts?.length) return null;
                    const correct = new Set(q.correctAnswer.toUpperCase().split(",").map((x) => x.trim().replace(/[^A-D]/g, "")));
                    const picked = new Set((answer?.answerText ?? "").toUpperCase().replace(/[^A-D]/g, "").split(""));
                    return (
                      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                        {opts.map((o, i) => {
                          const L = String.fromCharCode(65 + i);
                          const isRight = correct.has(L);
                          const isPicked = picked.has(L);
                          return (
                            <li
                              key={i}
                              className={cn(
                                "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm",
                                isRight ? "border-[hsl(var(--success)/0.5)] bg-[hsl(var(--success)/0.07)]" : isPicked ? "border-[hsl(var(--pen)/0.5)] bg-[hsl(var(--pen)/0.06)]" : "pp-hair",
                              )}
                            >
                              <span
                                className={cn(
                                  "grid h-6 w-6 shrink-0 place-items-center rounded-full font-mono text-[11px]",
                                  isPicked ? "bg-foreground text-background" : "shadow-[inset_0_0_0_1.5px_hsl(var(--foreground)/0.3)]",
                                )}
                              >
                                {L}
                              </span>
                              <span className="min-w-0 flex-1">{o.replace(/^[A-D][).:]\s*/, "")}</span>
                              {isRight ? <CheckCircle2 className="h-4 w-4 shrink-0 text-[hsl(var(--success))]" aria-label="Correct option" /> : isPicked ? <XCircle className="h-4 w-4 shrink-0 pen-ink" aria-label="Your pick" /> : null}
                            </li>
                          );
                        })}
                      </ul>
                    );
                  })()}

                  {answer?.answerText && (
                    <div className="mt-4 rounded-xl bg-muted/70 p-3.5">
                      <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Your answer</p>
                      <p className="text-sm">{answer.answerText}</p>
                    </div>
                  )}

                  {!isCorrect && (
                    <div className="mt-3 rounded-xl border border-[hsl(var(--success)/0.4)] bg-[hsl(var(--success)/0.06)] p-3.5">
                      <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[hsl(var(--success))]">Correct answer</p>
                      <p className="text-sm">{q.correctAnswer}</p>
                    </div>
                  )}

                  {answer?.aiFeedback && (
                    <div className="mt-3 border-l-2 border-[hsl(var(--pen)/0.6)] py-1 pl-4">
                      <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.14em] pen-ink">Feedback</p>
                      <p className="font-serif-i text-lg leading-snug">{answer.aiFeedback}</p>
                    </div>
                  )}

                  {!isCorrect && answer && sessionId && (
                    <ExplainMistake
                      sessionId={sessionId}
                      questionId={q.id}
                      attempted={Boolean(answer.answerText || answer.answerImageUrl)}
                      devicePayload={
                        deviceSession
                          ? {
                              question: { questionText: q.questionText, options: Array.isArray(q.options) ? q.options : null, correctAnswer: q.correctAnswer, solution: q.solution, marks: q.marks, type: q.type, chapterName: q.chapterName },
                              answer: { answerText: answer.answerText, hasImage: Boolean(answer.answerImageUrl), marksAwarded: answer.marksAwarded, aiFeedback: answer.aiFeedback },
                            }
                          : undefined
                      }
                    />
                  )}

                  {!isCorrect && q.solution && (
                    <details className="group mt-3">
                      <summary className="inline-flex min-h-10 cursor-pointer list-none items-center gap-1.5 rounded font-mono text-[11px] uppercase tracking-[0.14em] text-primary hover:underline">
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-open:rotate-90" aria-hidden />
                        See the full solution
                      </summary>
                      <div className="mt-2 rounded-xl bg-muted/70 p-3.5">
                        <p className="whitespace-pre-wrap text-sm">{q.solution}</p>
                      </div>
                    </details>
                  )}
                </MarkedQuestion>
              );
            })}
          </div>
        </section>

        <div className="no-print border-t pp-hair py-20 text-center sm:py-28">
          <p className="text-4xl font-semibold tracking-[-0.04em] sm:text-6xl">
            Go <span className="font-serif-i font-normal">again?</span>
          </p>
          <p className="mt-3 text-muted-foreground">The next paper picks up where this one left off.</p>
          <Button asChild size="lg" className="mt-8 h-14 px-8 text-base">
            <Link href="/setup">
              Start another paper
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Wrapper that sets data-seen once it scrolls into view, so the ink and pen inside it play. */
function Seen({ as = "div", className, children }: { as?: "div" | "section"; className?: string; children: React.ReactNode }) {
  const [ref, seen] = useSeen<HTMLElement>(0.15);
  const Tag = as as "div";
  return (
    <Tag ref={ref as React.Ref<HTMLDivElement>} data-seen={seen ? "true" : "false"} className={className}>
      {children}
    </Tag>
  );
}

function ScoreHero({ children }: { children: React.ReactNode }) {
  const [ref, seen] = useSeen<HTMLElement>(0.1);
  return (
    <section ref={ref} data-seen={seen ? "true" : "false"} className="pp-band border-b pp-hair">
      <div className={cn(WRAP, "grid max-w-[1180px] items-center gap-12 py-12 sm:py-16 lg:grid-cols-[1fr_auto] lg:gap-16 lg:py-24")}>{children}</div>
    </section>
  );
}

function BreakdownRow({ label, obtained, total, pct, d, small, capital }: { label: string; obtained: number; total: number; pct: number; d: number; small?: boolean; capital?: boolean }) {
  const b = scoreBand(pct);
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3">
        <span className={cn("min-w-0 truncate", small ? "text-sm text-foreground/85" : "text-base", capital && "capitalize")}>{label}</span>
        <span className={cn("shrink-0 font-mono text-xs tabular-nums", b.text)}>
          {obtained}/{total}
        </span>
      </div>
      <div className="relative mt-2 h-[3px] w-full overflow-hidden rounded-full bg-foreground/[0.08]">
        <span className={cn("bk-line absolute inset-0 rounded-full", b.bar)} style={{ ["--w" as string]: Math.max(0.01, pct / 100), ["--d" as string]: d }} />
      </div>
    </li>
  );
}

/** One marked answer: a red-pen tick or cross and the marks in the margin, drawn as it scrolls in. */
function MarkedQuestion({ kind, score, children }: { kind: MarkKind; score: string; children: React.ReactNode }) {
  const [ref, seen] = useSeen<HTMLElement>(0.25);
  return (
    <article ref={ref} data-seen={seen ? "true" : "false"} className="margin-rule grid grid-cols-[3.25rem_1fr] gap-x-4 border-t pp-hair py-8 sm:grid-cols-[4.25rem_1fr] sm:gap-x-7 sm:py-10">
      <div className="flex flex-col items-center gap-1 pr-2 pt-0.5" aria-hidden>
        <PenMark kind={kind} d={150} className="h-9 w-9 sm:h-11 sm:w-11" />
        <span className="pen-score font-serif-i text-lg leading-none pen-ink sm:text-xl" style={{ ["--d" as string]: 150 }}>
          {score}
        </span>
      </div>
      <div className="min-w-0">{children}</div>
    </article>
  );
}

/** XP gained for this paper, the level line moving from before to after, a level-up stamp and new badges. */
function RewardCard({ gained, before, after, newBadges }: { gained: number; before: Progression; after: Progression; newBadges: ProgressBadge[] }) {
  const levelledUp = after.level.level > before.level.level;
  const [ref, seen] = useSeen<HTMLElement>(0.2);
  return (
    <section ref={ref} data-seen={seen ? "true" : "false"} className="no-print py-14 sm:py-20">
      <Eyebrow n="02">This paper</Eyebrow>
      <div className="mt-6 grid gap-10 lg:grid-cols-[auto_1fr] lg:items-end lg:gap-20">
        <div>
          <p className="font-display text-[clamp(3.5rem,11vw,7rem)] font-semibold leading-[0.9] tracking-[-0.06em] tabular-nums">
            <span className="hl" style={{ ["--d" as string]: 900 }}>
              +<CountUp to={gained} delay={400} />
            </span>
            <span className="ml-2 font-serif-i text-[0.5em] font-normal tracking-[-0.02em]">XP</span>
          </p>
          <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">for this paper</p>
        </div>
        <div>
          {levelledUp && (
            <motion.p
              initial={{ opacity: 0, scale: 1.6, rotate: -14 }}
              animate={seen ? { opacity: 1, scale: 1, rotate: -4 } : undefined}
              transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.9 }}
              className="mb-6 inline-flex items-center gap-2 rounded-md px-3 py-1.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] pen-ink shadow-[inset_0_0_0_1.5px_hsl(var(--pen)),inset_0_0_0_4px_hsl(var(--background)),inset_0_0_0_5px_hsl(var(--pen)/0.5)]"
            >
              Level up! You&apos;re now Level {after.level.level}: {after.level.rank}
            </motion.p>
          )}
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-lg font-medium">
              Level {after.level.level} <span className="text-muted-foreground">·</span> <span className="font-serif-i text-xl">{after.level.rank}</span>
            </span>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              {after.level.toNext} XP to Level {after.level.level + 1}
            </span>
          </div>
          {seen && <InkProgress from={levelledUp ? 0 : before.level.pct} pct={after.level.pct} label={`Level ${after.level.level} progress`} />}
          {!seen && <div className="h-[14px]" />}
          <div className="mt-6 flex flex-wrap gap-3">
            {after.streak.current > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full border pp-hair px-3 py-1.5 text-sm">
                <Flame className="flame h-4 w-4 text-tone-amber" aria-hidden />
                {after.streak.current}-day streak
              </span>
            )}
            {newBadges.map((b, i) => {
              const look = BADGE_LOOK[b.key];
              return (
                <span key={b.key} className="pp-stamp" style={{ ["--d" as string]: 1100 + i * 150 }}>
                  <look.icon className="h-3.5 w-3.5" aria-hidden />
                  New badge: {b.name}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function ResultsPage() {
  return (
    <Suspense fallback={<InkLoader eyebrow="Results" title="Loading results..." message="" pct={null} label="Loading results" />}>
      <ResultsContent />
    </Suspense>
  );
}
