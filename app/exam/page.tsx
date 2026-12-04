"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useExamStore, QuestionStatus } from "@/lib/store/exam-store";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { CameraCapture } from "@/components/exam/camera-capture";
import { uploadAnswers, type AnswerUpload } from "@/lib/submit";
import { deletePhoto, loadPhotos, savePhoto } from "@/lib/photo-store";
import { clearPhotosKeepingHeldBack } from "@/lib/device/photos";
import { AlertTriangle, ArrowLeft, ArrowRight, Bookmark, Clock, Eraser } from "lucide-react";
import { LogoMark } from "@/components/brand/site-header";
import { Progress } from "@/components/ui/progress";
import { device, isDeviceId } from "@/lib/device/store";
import { toExamQuestions } from "@/lib/device/paper";

// Quiet palette for the exam room: soft tints from the shared tokens, nothing bright.
const STATUS_COLORS: Record<QuestionStatus, string> = {
  not_visited: "bg-muted text-muted-foreground border-border",
  visited: "bg-tone-sky-soft text-tone-sky-fg border-tone-sky-border",
  answered: "bg-tone-green-soft text-tone-green-fg border-tone-green-border",
  marked_for_review: "bg-tone-amber-soft text-tone-amber-fg border-tone-amber-border",
  answered_and_marked: "bg-tone-lemon-soft text-tone-lemon-fg border-tone-lemon-border",
};

export default function ExamPage() {
  const router = useRouter();
  const { toast } = useToast();
  const store = useExamStore();
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [showWarning, setShowWarning] = useState(false);
  const [warningMessage, setWarningMessage] = useState("");
  const [showTimeWarning, setShowTimeWarning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const warningShownRef = useRef<Set<number>>(new Set());
  const submittingRef = useRef(false);
  // A refresh also fires blur/visibilitychange. Refreshing is safe now (the exam is restored),
  // and the request would be cut off by the unload anyway, so it isn't counted as a violation.
  const unloadingRef = useRef(false);
  useEffect(() => {
    const mark = () => { unloadingRef.current = true; };
    window.addEventListener("beforeunload", mark);
    window.addEventListener("pagehide", mark);
    return () => {
      window.removeEventListener("beforeunload", mark);
      window.removeEventListener("pagehide", mark);
    };
  }, []);

  const {
    sessionId,
    questions,
    currentQuestionIndex,
    answers,
    answerImages,
    questionStatuses,
    timeRemaining,
    violationCount,
    isSubmitted,
    studentName,
    isCameraActive,
  } = store;

  const currentQuestion = questions[currentQuestionIndex];

  const [restoring, setRestoring] = useState(false);
  // The saved exam is read from localStorage after the first render. Deciding before that
  // finished sent students to /setup on every refresh, so wait for it.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const unsub = useExamStore.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useExamStore.persist.hasHydrated());
    return unsub;
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (isSubmitted && sessionId) {
      router.replace("/results?sessionId=" + sessionId);
      return;
    }
    if (!sessionId) {
      router.replace("/setup");
      return;
    }
    if (questions.length > 0 || restoring) return;
    // A refresh drops the questions (they aren't kept in localStorage): fetch them back from the
    // server, which also gives the real deadline, and reload photos from IndexedDB.
    setRestoring(true);
    (async () => {
      try {
        if (isDeviceId(sessionId)) {
          // A paper kept on this device: everything is local, including the clock.
          const local = device.session(sessionId);
          if (!local) throw new Error("missing");
          const left = (new Date(local.startTime).getTime() + local.duration * 1000 - Date.now()) / 1000;
          if (local.status !== "active" || left <= 0) {
            router.replace("/results?sessionId=" + sessionId);
            return;
          }
          store.resumeExam(sessionId, toExamQuestions(local), left, local.duration, await loadPhotos(sessionId));
          toast({ title: "Exam restored", description: "Your answers were kept. The timer kept running." });
          return;
        }
        const res = await fetch(`/api/exam-session?sessionId=${sessionId}`);
        if (!res.ok) throw new Error(String(res.status));
        const { session } = await res.json();
        if (session.status !== "active" || new Date(session.deadline).getTime() <= Date.now()) {
          router.replace("/results?sessionId=" + sessionId);
          return;
        }
        const photos = await loadPhotos(sessionId);
        // Timer = real time left (duration is in seconds; the server's grace period is not shown).
        const secondsLeft = (new Date(session.startTime).getTime() + session.duration * 1000 - Date.now()) / 1000;
        store.resumeExam(sessionId, session.questions, secondsLeft, session.duration, photos);
        toast({ title: "Exam restored", description: "Your answers were kept. The timer kept running." });
      } catch {
        router.replace("/setup");
      } finally {
        setRestoring(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, sessionId, questions.length, isSubmitted]);

  useEffect(() => {
    timerRef.current = setInterval(() => {
      store.decrementTimer();
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (timeRemaining <= 0 && sessionId && !isSubmitted) {
      handleSubmit(true);
      return;
    }
    const warningTimes = [1800, 900, 300];
    for (const t of warningTimes) {
      if (timeRemaining === t && !warningShownRef.current.has(t)) {
        warningShownRef.current.add(t);
        const mins = t / 60;
        setShowTimeWarning(true);
        toast({
          title: `${mins} minutes remaining`,
          description: "Please manage your time wisely.",
          variant: mins <= 5 ? "destructive" : "default",
        });
        setTimeout(() => setShowTimeWarning(false), 3000);
      }
    }
  }, [timeRemaining]);

  // Anti-cheat: tab switch detection
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.hidden && !isSubmitted && !store.isCameraActive) {
        handleViolation("Tab switch detected!");
      }
    }
    function handleBlur() {
      if (!isSubmitted && !store.isCameraActive) {
        handleViolation("Window focus lost!");
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      // Shortcuts (not while typing): 1-4 / A-D pick an option, ← → move between questions.
      const t = e.target as HTMLElement | null;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const st = useExamStore.getState();
        const q = st.questions[st.currentQuestionIndex];
        if (e.key === "ArrowRight") { st.nextQuestion(); return; }
        if (e.key === "ArrowLeft") { st.prevQuestion(); return; }
        const pick = "1234".indexOf(e.key) >= 0 ? "1234".indexOf(e.key) : "abcd".indexOf(e.key.toLowerCase());
        if (q && pick >= 0 && (q.type === "mcq" || q.type === "assertion_reason") && q.options && pick < q.options.length) {
          st.setAnswer(q.id, String.fromCharCode(65 + pick));
          return;
        }
      }
      if (
        (e.ctrlKey && (e.key === "c" || e.key === "v" || e.key === "u")) ||
        e.key === "F12" ||
        (e.ctrlKey && e.shiftKey && e.key === "I")
      ) {
        e.preventDefault();
        handleViolation("Prohibited keyboard shortcut detected!");
      }
    }
    function handleContextMenu(e: MouseEvent) {
      e.preventDefault();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("contextmenu", handleContextMenu);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("contextmenu", handleContextMenu);
    };
  }, [isSubmitted, violationCount, isCameraActive]);

  // Request fullscreen
  useEffect(() => {
    async function requestFS() {
      try {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
          store.setFullscreen(true);
        }
      } catch { /* user denied */ }
    }
    if (sessionId && !isSubmitted) {
      requestFS();
    }
  }, [sessionId]);

  const handleViolation = useCallback((message: string) => {
    // Leaving the page after pressing Submit fires blur/visibility events — those aren't cheating.
    if (submittingRef.current || unloadingRef.current) return;
    const newCount = violationCount + 1;
    store.addViolation();

    if (!isDeviceId(sessionId)) fetch("/api/exam-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, violationCount: newCount }),
    }).catch(console.error);

    if (newCount >= 2) {
      handleSubmit(true);
      return;
    }

    setWarningMessage(message + " One more violation will auto-submit your exam.");
    setShowWarning(true);
    setTimeout(() => setShowWarning(false), 5000);
  }, [violationCount, sessionId]);

  async function handleSubmit(auto = false) {
    if (isSubmitting || submittingRef.current) return;
    submittingRef.current = true;
    setIsSubmitting(true);
    setShowSubmitDialog(false);

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }

      if (isDeviceId(sessionId)) {
        // Device paper: keep the answers here; photos stay in IndexedDB until the results page marks them.
        device.updateSession(sessionId!, { answers, photoIds: Object.keys(answerImages), status: "submitted", autoSubmitted: auto });
        store.submitExam();
        router.replace("/results?sessionId=" + sessionId);
        return;
      }

      // Build one upload per answer (text) and per photo, then send them with checks + retries.
      const labelFor = (qId: string) => {
        const idx = questions.findIndex((q) => q.id === qId);
        return idx >= 0 ? `Q${idx + 1}` : "a question";
      };
      const uploads: AnswerUpload[] = [];
      for (const [qId, answer] of Object.entries(answers)) {
        const formData = new FormData();
        formData.append("sessionId", sessionId!);
        formData.append("questionId", qId);
        formData.append("answerText", typeof answer === "string" ? answer : JSON.stringify(answer));
        uploads.push({ questionId: qId, body: formData, label: labelFor(qId) });
      }
      for (const [qId, imageData] of Object.entries(answerImages)) {
        const blob = await (await fetch(imageData)).blob();
        const formData = new FormData();
        formData.append("sessionId", sessionId!);
        formData.append("questionId", qId);
        formData.append("answerImage", blob, `${qId}.jpg`);
        uploads.push({ questionId: qId, body: formData, label: `${labelFor(qId)} photo` });
      }

      const failures = await uploadAnswers(uploads);
      const retryable = failures.filter((f) => !f.permanent);
      if (retryable.length > 0 && !auto) {
        // Don't leave the exam with unsaved answers: let the student retry.
        toast({
          title: `${retryable.length} answer(s) not saved yet`,
          description: `${retryable.map((f) => f.label).join(", ")} — ${retryable[0].message}. Tap Submit again to retry.`,
          variant: "destructive",
        });
        submittingRef.current = false;
        setIsSubmitting(false);
        return;
      }
      if (failures.length > 0) {
        toast({
          title: "Some answers could not be saved",
          description: failures.map((f) => `${f.label}: ${f.message}`).join(" · "),
          variant: "destructive",
        });
      }

      if (auto) {
        await fetch("/api/exam-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, autoSubmitted: true }),
        });
      }

      store.submitExam();
      void clearPhotosKeepingHeldBack();
      router.replace("/results?sessionId=" + sessionId);
    } catch (error) {
      console.error("Submit error:", error);
      toast({ title: "Submission failed", description: "Please tap Submit again.", variant: "destructive" });
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  function formatTime(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  }

  function getAnswerCounts() {
    const statuses = Object.values(questionStatuses);
    return {
      answered: statuses.filter((s) => s === "answered" || s === "answered_and_marked").length,
      unanswered: statuses.filter((s) => s === "not_visited" || s === "visited").length,
      marked: statuses.filter((s) => s === "marked_for_review" || s === "answered_and_marked").length,
      total: questions.length,
    };
  }

  const isMCQType = currentQuestion?.type === "mcq" || currentQuestion?.type === "assertion_reason";
  const isIntegerType = currentQuestion?.type === "integer";
  const isMultipleCorrect = currentQuestion?.type === "multiple_correct";
  const isWrittenType = !isMCQType && !isIntegerType && !isMultipleCorrect;

  if (!currentQuestion) {
    return restoring ? (
      <div className="min-h-screen flex items-center justify-center font-semibold text-muted-foreground">Restoring your exam…</div>
    ) : null;
  }

  const counts = getAnswerCounts();

  return (
    <div className="min-h-screen flex flex-col select-none bg-background/60">
      {/* Warning Overlay */}
      {showWarning && (
        <div role="alert" className="fixed inset-0 z-[100] flex items-center justify-center bg-foreground/50 p-4 backdrop-blur-sm">
          <div className="clay max-w-md border-4 border-destructive p-8 text-center">
            <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-destructive text-destructive-foreground shadow-[0_4px_0_hsl(var(--destructive-edge))]">
              <AlertTriangle className="h-8 w-8" aria-hidden />
            </span>
            <h2 className="mb-2 text-3xl font-extrabold">Stay on this page</h2>
            <p className="text-lg">{warningMessage}</p>
          </div>
        </div>
      )}

      {/* Top Bar */}
      <div className="sticky top-0 z-40 px-3 pt-3 no-print">
      <div className="clay flex flex-wrap items-center justify-between gap-2 rounded-[1.4rem] px-3 py-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <LogoMark className="h-9 w-9 text-lg" />
          <span className="hidden truncate text-sm font-bold sm:inline">{studentName}</span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="rounded-full bg-muted px-3 py-1.5 text-sm font-bold tabular-nums">
            Q {currentQuestionIndex + 1} / {questions.length}
          </span>
          <div
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-lg font-bold tabular-nums ${
              timeRemaining < 600 ? "animate-pulse bg-tone-coral text-ink" : "bg-foreground text-background"
            }`}
          >
            <Clock className="h-4 w-4" aria-hidden />
            <span className="sr-only">Time left: </span>
            {formatTime(timeRemaining)}
          </div>
          <Button
            variant="destructive"
            size="sm"
            className="h-10 px-4"
            onClick={() => setShowSubmitDialog(true)}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Submitting…" : "Submit"}
          </Button>
        </div>
      </div>
      <div className="mx-auto mt-2 flex max-w-5xl items-center gap-3 px-1">
        <Progress value={(counts.answered / Math.max(1, counts.total)) * 100} className="h-2.5" indicatorClassName="bg-tone-green" aria-label="Questions answered" />
        <span className="shrink-0 text-xs font-bold text-muted-foreground tabular-nums">{counts.answered}/{counts.total} answered</span>
      </div>
      </div>

      {showTimeWarning && (
        <div role="status" className="mx-3 mt-2 rounded-full bg-tone-amber-soft py-1.5 text-center text-sm font-bold text-tone-amber-fg">
          Time check: {formatTime(timeRemaining)} left.
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Question Navigation - Side Panel */}
        <div className="clay m-3 p-4 no-print lg:sticky lg:top-28 lg:mb-3 lg:w-72 lg:self-start">
          <div className="mb-3">
            <h3 className="mb-2 font-display text-lg font-extrabold">Questions</h3>
            <div className="mb-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold">
              <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded border bg-muted" /> Not seen</span>
              <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded border border-tone-green-border bg-tone-green-soft" /> Answered</span>
              <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded border border-tone-amber-border bg-tone-amber-soft" /> Review</span>
            </div>
          </div>
          <ScrollArea className="lg:h-[calc(100vh-280px)]">
            <div className="grid max-h-44 grid-cols-7 gap-2 overflow-y-auto p-1 sm:grid-cols-10 lg:max-h-none lg:grid-cols-5 lg:overflow-visible">
              {questions.map((q, idx) => (
                <button
                  key={q.id}
                  onClick={() => store.goToQuestion(idx)}
                  aria-current={idx === currentQuestionIndex ? "true" : undefined}
                  className={`h-10 w-10 rounded-xl border-2 text-sm font-bold transition-transform duration-200 hover:-translate-y-0.5 active:scale-90 ${
                    idx === currentQuestionIndex
                      ? "scale-110 ring-2 ring-primary ring-offset-2 ring-offset-card"
                      : ""
                  } ${STATUS_COLORS[questionStatuses[q.id] || "not_visited"]}`}
                >
                  {q.questionNumber}
                </button>
              ))}
            </div>
          </ScrollArea>
        </div>

        {/* Main Question Area */}
        <div className="flex-1 overflow-y-auto p-3 lg:p-6">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              <Badge className="px-3 py-1">{currentQuestion.section.replace(/_/g, " ").toUpperCase()}</Badge>
              <Badge variant="outline">{currentQuestion.marks} mark{currentQuestion.marks > 1 ? "s" : ""}</Badge>
              <Badge variant="secondary">{currentQuestion.difficulty}</Badge>
              <Badge variant="outline" className="text-xs">{currentQuestion.chapterName}</Badge>
              {currentQuestion.negativeMarks > 0 && (
                <Badge variant="destructive" className="text-xs">
                  -{currentQuestion.negativeMarks} for wrong
                </Badge>
              )}
            </div>

            <Card key={currentQuestion.id} className="mb-5 animate-in fade-in slide-in-from-right-4 duration-300">
              <CardContent className="flex gap-4 p-5 sm:p-7">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary font-display font-extrabold text-primary-foreground shadow-[0_3px_0_hsl(var(--primary-edge))]">
                  Q{currentQuestion.questionNumber}
                </span>
                <p className="whitespace-pre-wrap pt-1.5 text-lg leading-relaxed">{currentQuestion.questionText}</p>
              </CardContent>
            </Card>

            {/* Sub-parts display */}
            {currentQuestion.hasSubParts && currentQuestion.subParts && (
              <Card className="mb-5">
                <CardContent className="p-6 space-y-3">
                  <h4 className="font-semibold text-sm text-muted-foreground">Sub-parts:</h4>
                  {currentQuestion.subParts.map((sp, i) => (
                    <div key={i} className="pl-4 border-l-2 border-primary/20">
                      <p className="text-sm">
                        <span className="font-medium">({String.fromCharCode(97 + i)})</span> {sp.questionText}{" "}
                        <span className="text-muted-foreground">({sp.marks} mark{sp.marks > 1 ? "s" : ""})</span>
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Answer Section */}
            <Card>
              <CardContent className="p-6">
                <h3 className="mb-4 font-display text-lg font-extrabold">Your answer</h3>

                {isMCQType && currentQuestion.options && (
                  <RadioGroup
                    value={(answers[currentQuestion.id] as string) || ""}
                    onValueChange={(val) => store.setAnswer(currentQuestion.id, val)}
                  >
                    <div className="space-y-3">
                      {currentQuestion.options.map((opt, i) => (
                        <label
                          key={i}
                          className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 bg-background p-3.5 transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 hover:border-input active:scale-[0.98] has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-secondary has-[[data-state=checked]]:shadow-[0_3px_0_hsl(var(--primary)/0.35)]"
                        >
                          <RadioGroupItem value={String.fromCharCode(65 + i)} id={`opt-${i}`} />
                          <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-muted font-display font-extrabold">{String.fromCharCode(65 + i)}</span>
                          <Label htmlFor={`opt-${i}`} className="flex-1 cursor-pointer text-base">
                            {opt}
                          </Label>
                        </label>
                      ))}
                    </div>
                  </RadioGroup>
                )}

                {isIntegerType && (
                  <Input
                    type="number"
                    placeholder="Enter your numerical answer"
                    value={(answers[currentQuestion.id] as string) || ""}
                    onChange={(e) => store.setAnswer(currentQuestion.id, e.target.value)}
                    className="h-14 max-w-xs text-xl font-bold"
                  />
                )}

                {isMultipleCorrect && currentQuestion.options && (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground mb-2">Select all correct options:</p>
                    {currentQuestion.options.map((opt, i) => {
                      const letter = String.fromCharCode(65 + i);
                      const selected = ((answers[currentQuestion.id] as string[]) || []).includes(letter);
                      return (
                        <label
                          key={i}
                          className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 bg-background p-3.5 transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 hover:border-input active:scale-[0.98] has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-secondary has-[[data-state=checked]]:shadow-[0_3px_0_hsl(var(--primary)/0.35)]"
                        >
                          <Checkbox
                            checked={selected}
                            onCheckedChange={(checked) => {
                              const current = (answers[currentQuestion.id] as string[]) || [];
                              if (checked) {
                                store.setAnswer(currentQuestion.id, [...current, letter]);
                              } else {
                                store.setAnswer(currentQuestion.id, current.filter((c) => c !== letter));
                              }
                            }}
                          />
                          <span className="text-base">{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                )}

                {isWrittenType && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-4">
                      Write your answer on paper and photograph it, or type it below.
                    </p>
                    <CameraCapture
                      questionId={currentQuestion.id}
                      existingImage={answerImages[currentQuestion.id]}
                      onCapture={(imageData) => {
                        store.setAnswerImage(currentQuestion.id, imageData);
                        void savePhoto(sessionId!, currentQuestion.id, imageData);
                      }}
                    />
                    <div className="mt-4">
                      <Label className="text-sm text-muted-foreground">Or type your answer:</Label>
                      <textarea
                        className="mt-2 min-h-[140px] w-full resize-y rounded-2xl border-2 bg-background p-4 text-base focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
                        placeholder="Type your answer here..."
                        value={(answers[currentQuestion.id] as string) || ""}
                        onChange={(e) => store.setAnswer(currentQuestion.id, e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Navigation Buttons */}
            <div className="mt-6 flex items-center justify-between flex-wrap gap-3">
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="h-11" onClick={() => {
                  store.clearAnswer(currentQuestion.id);
                  void deletePhoto(sessionId!, currentQuestion.id);
                }}>
                  <Eraser aria-hidden />
                  Clear
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 border-tone-amber-border text-tone-amber-fg hover:bg-tone-amber-soft hover:text-tone-amber-fg"
                  onClick={() => store.markForReview(currentQuestion.id)}
                >
                  <Bookmark aria-hidden />
                  Mark for review
                </Button>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => store.prevQuestion()}
                  disabled={currentQuestionIndex === 0}
                >
                  <ArrowLeft aria-hidden />
                  Previous
                </Button>
                <Button
                  className="px-7"
                  onClick={() => store.nextQuestion()}
                  disabled={currentQuestionIndex === questions.length - 1}
                >
                  Next
                  <ArrowRight aria-hidden />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="no-print hidden pb-6 text-center text-xs font-semibold text-muted-foreground lg:block">
        Shortcuts: 1–4 pick an option · ← → previous / next
      </p>

      {/* Submit Confirmation Dialog */}
      <Dialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-2xl">Hand in your paper?</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl bg-tone-green-soft p-3 text-center">
                <div className="font-display text-3xl font-extrabold text-tone-green-fg">{counts.answered}</div>
                <div className="text-xs text-muted-foreground">Answered</div>
              </div>
              <div className="rounded-2xl bg-muted p-3 text-center">
                <div className="font-display text-3xl font-extrabold text-foreground">{counts.unanswered}</div>
                <div className="text-xs text-muted-foreground">Unanswered</div>
              </div>
              <div className="rounded-2xl bg-tone-amber-soft p-3 text-center">
                <div className="font-display text-3xl font-extrabold text-tone-amber-fg">{counts.marked}</div>
                <div className="text-xs text-muted-foreground">Marked for Review</div>
              </div>
              <div className="rounded-2xl bg-tone-sky-soft p-3 text-center">
                <div className="font-display text-3xl font-extrabold text-tone-sky-fg">{counts.total}</div>
                <div className="text-xs text-muted-foreground">Total</div>
              </div>
            </div>
            {counts.unanswered > 0 && (
              <p className="flex items-center gap-1.5 text-tone-amber-fg font-medium">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
                {counts.unanswered} question{counts.unanswered === 1 ? " is" : "s are"} still blank.
              </p>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowSubmitDialog(false)}>
              Keep going
            </Button>
            <Button variant="destructive" onClick={() => handleSubmit(false)} disabled={isSubmitting}>
              {isSubmitting ? "Submitting…" : "Submit and see marks"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
