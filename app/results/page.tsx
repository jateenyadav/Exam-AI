"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { SiteHeader } from "@/components/brand/site-header";
import { ScoreRing } from "@/components/brand/score-ring";
import { scoreBand } from "@/lib/score-band";
import { MODE_LABELS, subjectStyle } from "@/lib/subject-colors";
import { ArrowRight, Check, CheckCircle2, CircleDashed, CircleMinus, Flame, Lightbulb, Loader2, Mail, Plus, Printer, Share2, Smartphone, Sparkles, Star, TrendingUp, XCircle } from "lucide-react";
import { progressionFor, xpForExam, type Badge as ProgressBadge, type FinishedExam, type Progression } from "@/lib/progress";
import { XpBar } from "@/components/clay/xp-bar";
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
      <div className="min-h-screen flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full mx-4"
        >
          <Card>
            <CardContent className="p-8 text-center" aria-live="polite">
              <div aria-hidden className="mb-6 flex items-end justify-center gap-2">
                {["bg-tone-pink", "bg-tone-lemon", "bg-tone-sky"].map((c, i) => (
                  <span key={c} className={`h-5 w-5 animate-bounce rounded-full ${c} shadow-[inset_0_2px_0_hsl(0_0%_100%/0.4)]`} style={{ animationDelay: `${i * 0.15}s` }} />
                ))}
              </div>
              <h2 className="mb-2 text-2xl font-extrabold">Marking your paper</h2>
              <p className="mb-6 text-sm text-muted-foreground">
                {evalProgress < 40 ? "Reading your answers and photos…" : evalProgress < 75 ? "Checking your working, step by step…" : "Adding up marks and XP…"}
              </p>
              <XpBar pct={evalProgress} label="Marking progress" />
              <p className="mt-3 text-sm font-semibold text-muted-foreground">{evalProgress}%</p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md mx-4">
          <CardContent className="p-8 text-center">
            <p className="text-xl mb-4">No results available</p>
            <Link href="/setup">
              <Button>Start a new paper</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const modeLabels = MODE_LABELS;
  const band = scoreBand(result.percentage);
  const subject = sessionInfo ? subjectStyle(sessionInfo.subject) : null;

  return (
    <div className="min-h-screen">
      <SiteHeader compact className="no-print">
        <Button
          variant="outline"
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
          <span className="hidden sm:inline">Share</span>
        </Button>
        <Button variant="outline" size="sm" className="h-10" onClick={() => window.print()} aria-label="Print / Save PDF">
          <Printer aria-hidden />
          <span className="hidden sm:inline">Print / Save PDF</span>
        </Button>
        {hasEmail && (
          <Button variant="outline" size="sm" className="h-10" onClick={sendEmail}
            disabled={isSendingEmail || emailSent}
            aria-label={emailSent ? "Email Sent" : isSendingEmail ? "Sending..." : "Resend Email"}
          >
            {emailSent ? <Check aria-hidden /> : isSendingEmail ? <Loader2 className="animate-spin" aria-hidden /> : <Mail aria-hidden />}
            <span className="hidden sm:inline">{emailSent ? "Email Sent" : isSendingEmail ? "Sending..." : "Resend Email"}</span>
          </Button>
        )}
        <Link href="/setup">
          <Button size="sm" className="h-10 px-4">
            <Plus aria-hidden />
            New paper
          </Button>
        </Link>
      </SiteHeader>

      <div className="container mx-auto max-w-5xl px-4 py-8">
        {/* Score Card: a ring coloured by score band, with the marks and a word next to it. */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="relative mb-6 overflow-hidden bg-[linear-gradient(150deg,hsl(var(--card))_40%,hsl(var(--sky-soft)))]">
            <CardContent className="relative flex flex-col items-center gap-6 p-6 text-center sm:flex-row sm:p-8 sm:text-left">
              <ScoreRing
                value={result.percentage}
                size={152}
                stroke={13}
                label={<span className="text-[1.7rem]">{result.percentage.toFixed(1)}%</span>}
                sublabel="score"
              />
              <div className="min-w-0 flex-1">
                {sessionInfo && (
                  <div className="mb-2 flex flex-wrap items-center justify-center gap-2 text-sm text-muted-foreground sm:justify-start">
                    <span>{sessionInfo.studentName}</span>
                    <span aria-hidden>·</span>
                    <span>{modeLabels[sessionInfo.mode] || sessionInfo.mode}{sessionInfo.quick ? " · Quick 10" : ""}</span>
                    {subject && (
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${subject.chip}`}>
                        <subject.icon className="h-3.5 w-3.5" aria-hidden />
                        {subject.label}
                      </span>
                    )}
                    {sessionInfo.onDevice && (
                      <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold" title="This paper is saved in this browser">
                        <Smartphone className="h-3.5 w-3.5" aria-hidden />
                        Saved on this device
                      </span>
                    )}
                  </div>
                )}
                <div className="font-display text-6xl font-extrabold tabular-nums tracking-tight">
                  {result.marksObtained}/{result.totalMarks}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <span className={`inline-flex items-center rounded-full border px-3 py-1 text-sm font-semibold ${band.chip}`}>{band.word}</span>
                  {result.estimatedGrade && (
                    <Badge variant="outline" className="rounded-full bg-card px-3 py-1 text-sm">
                      Grade: {result.estimatedGrade}
                    </Badge>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {deviceSession && heldBack(deviceSession).length > 0 && (
          <div role="status" className="no-print mb-6 flex flex-col items-start gap-3 rounded-[1.4rem] border-2 border-tone-amber-border bg-tone-amber-soft p-4 text-tone-amber-fg sm:flex-row sm:items-center">
            <p className="flex-1 text-sm font-semibold">
              {heldBack(deviceSession).length} written answer{heldBack(deviceSession).length === 1 ? " wasn't" : "s weren't"} marked yet (offline or the AI was busy). Their marks aren&apos;t in your score.
            </p>
            <Button size="sm" onClick={markHeldBack} disabled={regrading}>
              {regrading ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {regrading ? "Marking…" : "Mark them now"}
            </Button>
          </div>
        )}

        {reward && <RewardCard gained={xpForExam(result.percentage)} {...reward} />}

        {/* Section Breakdown */}
        <div className="grid gap-6 md:grid-cols-2 mb-6">
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}>
            <Card className="h-full">
              <CardHeader>
                <CardTitle className="text-xl">By section</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {Object.entries(result.sectionBreakdown).map(([section, data]) => {
                  const pct = data.total > 0 ? (data.obtained / data.total) * 100 : 0;
                  return (
                    <div key={section}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="capitalize">{section.replace(/_/g, " ")}</span>
                        <span className={`font-medium ${scoreBand(pct).text}`}>{data.obtained}/{data.total}</span>
                      </div>
                      <Progress value={pct} className="h-3" indicatorClassName={scoreBand(pct).bar} />
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}>
            <Card className="h-full">
              <CardHeader>
                <CardTitle className="text-xl">By chapter</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-80 overflow-y-auto">
                  {Object.entries(result.chapterBreakdown).map(([chapter, data]) => {
                    const pct = data.total > 0 ? (data.obtained / data.total) * 100 : 0;
                    return (
                      <div key={chapter}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-xs truncate mr-2">{chapter}</span>
                          <span className={`font-medium text-xs whitespace-nowrap ${scoreBand(pct).text}`}>{data.obtained}/{data.total}</span>
                        </div>
                        <Progress value={pct} className="h-2" indicatorClassName={scoreBand(pct).bar} />
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Strengths, Weaknesses, Recommendations */}
        <div className="grid gap-6 md:grid-cols-3 mb-6">
          {result.strengths.length > 0 && (
            <Card className="border-2 border-tone-green-border bg-tone-green-soft/60">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base text-tone-green-fg">
                  <CheckCircle2 className="h-[18px] w-[18px]" aria-hidden /> Strengths
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {result.strengths.map((s, i) => (
                    <li key={i} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-tone-green-fg" aria-hidden />
                      {s}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          {result.weaknesses.length > 0 && (
            <Card className="border-2 border-tone-coral-border bg-tone-coral-soft/60">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base text-tone-coral-fg">
                  <TrendingUp className="h-[18px] w-[18px]" aria-hidden /> To work on
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {result.weaknesses.map((w, i) => (
                    <li key={i} className="flex gap-2">
                      <CircleMinus className="mt-0.5 h-4 w-4 shrink-0 text-tone-coral-fg" aria-hidden />
                      {w}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
          {result.recommendations.length > 0 && (
            <Card className="border-2 border-tone-sky-border bg-tone-sky-soft/60">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base text-tone-sky-fg">
                  <Lightbulb className="h-[18px] w-[18px]" aria-hidden /> Next steps
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {result.recommendations.map((r, i) => (
                    <li key={i} className="flex gap-2">
                      <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-tone-sky-fg" aria-hidden />
                      {r}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>

        <Separator className="my-8" />

        {/* Question-wise Analysis */}
        <h2 className="mb-4 text-2xl font-extrabold">Question by question</h2>
        <div className="space-y-4">
          {questions.map((q) => {
            const answer = answers.find((a) => a.questionId === q.id);
            const isCorrect = answer?.isCorrect;
            const awarded = answer?.marksAwarded ?? 0;
            const attempted = Boolean(answer?.answerText || answer?.answerImageUrl);
            // Status chip: icon + word, never colour alone.
            const status = isCorrect
              ? { word: "Correct", icon: CheckCircle2, chip: "bg-tone-green-soft text-tone-green-fg border-tone-green-border", edge: "border-l-tone-green" }
              : awarded > 0
                ? { word: "Partly correct", icon: CircleDashed, chip: "bg-tone-amber-soft text-tone-amber-fg border-tone-amber-border", edge: "border-l-tone-amber" }
                : attempted
                  ? { word: "Wrong", icon: XCircle, chip: "bg-tone-coral-soft text-tone-coral-fg border-tone-coral-border", edge: "border-l-tone-coral" }
                  : { word: "Not answered", icon: CircleMinus, chip: "bg-muted text-muted-foreground border-border", edge: "border-l-border" };

            return (
              <motion.div key={q.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <Card className={`border-l-[6px] ${status.edge}`}>
                  <CardContent className="p-4 sm:p-5">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold">Q{q.questionNumber}</span>
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${status.chip}`}>
                          <status.icon className="h-3.5 w-3.5" aria-hidden />
                          {status.word}
                        </span>
                        <Badge variant="outline" className="rounded-full text-xs font-medium">
                          {awarded}/{q.marks} marks
                        </Badge>
                        <Badge variant="secondary" className="rounded-full text-xs font-medium">{q.chapterName}</Badge>
                      </div>
                    </div>

                    <p className="text-sm mb-3 whitespace-pre-wrap">{q.questionText}</p>

                    {(() => {
                      const opts = Array.isArray(q.options) ? q.options : typeof q.options === "string" ? (() => { try { return JSON.parse(q.options as string) as string[]; } catch { return null; } })() : null;
                      if (!opts?.length) return null;
                      const correct = new Set(q.correctAnswer.toUpperCase().split(",").map((x) => x.trim().replace(/[^A-D]/g, "")));
                      const picked = new Set((answer?.answerText ?? "").toUpperCase().replace(/[^A-D]/g, "").split(""));
                      return (
                        <ul className="mb-3 grid gap-2 sm:grid-cols-2">
                          {opts.map((o, i) => {
                            const L = String.fromCharCode(65 + i);
                            const isRight = correct.has(L);
                            const isPicked = picked.has(L);
                            return (
                              <li key={i} className={`flex items-center gap-2 rounded-2xl border-2 px-3 py-2 text-sm ${isRight ? "border-tone-green-border bg-tone-green-soft text-tone-green-fg" : isPicked ? "border-tone-coral-border bg-tone-coral-soft text-tone-coral-fg" : "border-border"}`}>
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-card font-display text-xs font-extrabold text-foreground">{L}</span>
                                <span className="min-w-0 flex-1">{o.replace(/^[A-D][).:]\s*/, "")}</span>
                                {isRight ? <CheckCircle2 className="h-4 w-4 shrink-0" aria-label="Correct option" /> : isPicked ? <XCircle className="h-4 w-4 shrink-0" aria-label="Your pick" /> : null}
                              </li>
                            );
                          })}
                        </ul>
                      );
                    })()}

                    {answer?.answerText && (
                      <div className="mb-2 rounded-2xl bg-muted p-3">
                        <p className="text-xs text-muted-foreground mb-1">Your answer</p>
                        <p className="text-sm">{answer.answerText}</p>
                      </div>
                    )}

                    {!isCorrect && (
                      <div className="rounded-2xl border border-tone-green-border bg-tone-green-soft p-3 mb-2">
                        <p className="text-xs text-tone-green-fg font-semibold mb-1">Correct answer</p>
                        <p className="text-sm">{q.correctAnswer}</p>
                      </div>
                    )}

                    {answer?.aiFeedback && (
                      <div className="rounded-2xl border border-tone-sky-border bg-tone-sky-soft p-3 mb-2">
                        <p className="text-xs text-tone-sky-fg font-semibold mb-1">Feedback</p>
                        <p className="text-sm">{answer.aiFeedback}</p>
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
                      <details className="mt-2">
                        <summary className="inline-flex min-h-8 cursor-pointer items-center rounded text-xs font-medium text-primary hover:underline">
                          See the full solution
                        </summary>
                        <div className="mt-2 rounded-2xl bg-muted p-3">
                          <p className="text-sm whitespace-pre-wrap">{q.solution}</p>
                        </div>
                      </details>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>

        <div className="mt-8 text-center no-print">
          <Link href="/setup">
            <Button size="lg" className="h-14 px-8 text-base">Go again: start another paper</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

/** XP gained for this paper, the level bar moving from before to after, a level-up banner and new badges. */
function RewardCard({ gained, before, after, newBadges }: { gained: number; before: Progression; after: Progression; newBadges: ProgressBadge[] }) {
  const levelledUp = after.level.level > before.level.level;
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 140, damping: 16, delay: 0.25 }}
      className="no-print mb-6"
    >
      <Card className="overflow-hidden">
        {levelledUp && (
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ type: "spring", stiffness: 120, damping: 14, delay: 0.9 }}
            className="flex items-center justify-center gap-2 bg-[linear-gradient(90deg,hsl(var(--pink)),hsl(var(--amber)),hsl(var(--lemon)))] px-4 py-3 font-display text-lg font-extrabold text-ink"
          >
            <Sparkles className="h-5 w-5" aria-hidden />
            Level up! You&apos;re now Level {after.level.level}: {after.level.rank}
          </motion.div>
        )}
        <CardContent className="grid gap-6 p-6 sm:grid-cols-[auto_1fr] sm:items-center sm:p-8">
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 items-center justify-center rounded-[1.25rem] bg-tone-lemon text-ink shadow-[0_4px_0_hsl(var(--lemon-fg)/0.5),inset_0_2px_0_hsl(0_0%_100%/0.5)]">
              <Star className="h-8 w-8 fill-current" aria-hidden />
            </span>
            <div>
              <p className="font-display text-4xl font-extrabold leading-none">
                +<CountUp to={gained} delay={400} /> XP
              </p>
              <p className="mt-1 text-sm font-semibold text-muted-foreground">for this paper</p>
            </div>
          </div>
          <div>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-sm font-semibold">
              <span>Level {after.level.level} · {after.level.rank}</span>
              <span className="text-muted-foreground">{after.level.toNext} XP to Level {after.level.level + 1}</span>
            </div>
            <XpBar from={levelledUp ? 0 : before.level.pct} pct={after.level.pct} label={`Level ${after.level.level} progress`} />
            <div className="mt-4 flex flex-wrap gap-2">
              {after.streak.current > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-tone-amber-soft px-3 py-1.5 text-sm font-bold text-tone-amber-fg">
                  <Flame className="flame h-4 w-4" aria-hidden />
                  {after.streak.current}-day streak
                </span>
              )}
              {newBadges.map((b) => {
                const look = BADGE_LOOK[b.key];
                return (
                  <motion.span
                    key={b.key}
                    initial={{ scale: 0, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 12, delay: 1.1 }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ${look.tile}`}
                  >
                    <look.icon className="h-4 w-4" aria-hidden />
                    New badge: {b.name}
                  </motion.span>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export default function ResultsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center" aria-live="polite">
          <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-primary" aria-hidden />
          <p>Loading results...</p>
        </div>
      </div>
    }>
      <ResultsContent />
    </Suspense>
  );
}
