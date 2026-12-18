"use client";

import "@/components/paper/paper.css";
import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useExamStore, QuestionStatus } from "@/lib/store/exam-store";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { CameraCapture } from "@/components/exam/camera-capture";
import { uploadAnswers, type AnswerUpload } from "@/lib/submit";
import { deletePhoto, loadPhotos, savePhoto } from "@/lib/photo-store";
import { clearPhotosKeepingHeldBack } from "@/lib/device/photos";
import { AlertTriangle, ArrowLeft, ArrowRight, Bookmark, Eraser } from "lucide-react";
import { AnimatePresence, motion, type Variants } from "framer-motion";
import { LogoMark } from "@/components/brand/site-header";
import { InkLoader, InkProgress } from "@/components/paper/kit";
import { cn } from "@/lib/utils";
import { device, isDeviceId } from "@/lib/device/store";
import { toExamQuestions } from "@/lib/device/paper";

// Palette key: how each question status looks as an answer-sheet bubble (see .pal-bub in paper.css).
const PALETTE_KEY: { s: QuestionStatus; label: string }[] = [
  { s: "not_visited", label: "Not seen" },
  { s: "visited", label: "Seen" },
  { s: "answered", label: "Answered" },
  { s: "marked_for_review", label: "Review" },
];

// Each question slides in from the side you are moving towards.
const QUESTION_MOTION: Variants = {
  enter: (d: number) => ({ opacity: 0, x: d * 48, filter: "blur(6px)" }),
  center: { opacity: 1, x: 0, filter: "blur(0px)", transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } },
  exit: (d: number) => ({ opacity: 0, x: d * -32, filter: "blur(4px)", transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } }),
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
  // Direction of travel for the question transition (presentation only).
  const lastIndexRef = useRef(currentQuestionIndex);
  const direction = currentQuestionIndex >= lastIndexRef.current ? 1 : -1;
  useEffect(() => {
    lastIndexRef.current = currentQuestionIndex;
  }, [currentQuestionIndex]);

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
      <InkLoader eyebrow="Exam" title={<>Restoring <span className="font-serif-i font-normal">your exam</span></>} message="Restoring your exam…" pct={null} label="Restoring the exam" />
    ) : null;
  }

  const counts = getAnswerCounts();
  const meta = [
    currentQuestion.section.replace(/_/g, " "),
    `${currentQuestion.marks} mark${currentQuestion.marks > 1 ? "s" : ""}`,
    currentQuestion.difficulty,
    currentQuestion.chapterName,
  ];
  const bubbleClass =
    "omr-fill peer h-8 w-8 border-[1.5px] border-foreground/35 bg-transparent data-[state=checked]:scale-100 data-[state=checked]:border-primary data-[state=checked]:bg-transparent [&_svg]:hidden";
  const bubbleLetter =
    "pointer-events-none absolute inset-0 grid place-items-center font-mono text-xs text-muted-foreground transition-colors duration-300 peer-data-[state=checked]:font-semibold peer-data-[state=checked]:text-primary-foreground";

  return (
    <div className="flex min-h-[100svh] select-none flex-col">
      {/* Warning Overlay */}
      {showWarning && (
        <div role="alert" className="handin fixed inset-0 z-[100] flex items-center justify-center bg-background/80 p-4 backdrop-blur-md">
          <div className="handin-sheet w-full max-w-md rounded-2xl border border-[hsl(var(--pen)/0.55)] bg-card p-8 text-center shadow-[0_40px_90px_-40px_hsl(var(--pen)/0.7)]">
            <span className="pp-stamp">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
              Warning
            </span>
            <h2 className="mt-6 text-3xl font-semibold tracking-[-0.03em]">
              Stay on <span className="font-serif-i font-normal pen-ink">this page</span>
            </h2>
            <p className="mt-3 text-muted-foreground">{warningMessage}</p>
          </div>
        </div>
      )}

      {/* Handing in: the paper lifts away, then the results page picks up the same ring for the marking. */}
      {isSubmitting && (
        <div className="handin fixed inset-0 z-[90] bg-background/95 backdrop-blur-sm">
          <InkLoader
            eyebrow="Pens down"
            title={
              <>
                Handing in <span className="font-serif-i font-normal">your paper</span>
              </>
            }
            message={`${counts.answered} of ${counts.total} answered. Saving them now.`}
            pct={null}
            label="Handing in"
          />
        </div>
      )}

      {/* Top Bar */}
      <header className="no-print sticky top-0 z-40 border-b pp-hair bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <LogoMark />
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-sm font-medium leading-tight">{studentName}</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Exam in progress</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 sm:gap-5">
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              <span className="text-foreground">Q {currentQuestionIndex + 1}</span> / {questions.length}
            </span>
            <div className={cn("flex items-center gap-2 font-mono text-[1.05rem] font-medium tabular-nums sm:text-xl", timeRemaining < 600 && "timer-low")}>
              <span aria-hidden className="timer-dot hidden h-2 w-2 rounded-full bg-current min-[360px]:block" />
              <span className="sr-only">Time left: </span>
              {formatTime(timeRemaining)}
            </div>
            <Button variant="destructive" size="sm" className="h-10 px-4" onClick={() => setShowSubmitDialog(true)} disabled={isSubmitting}>
              {isSubmitting ? "Submitting…" : "Submit"}
            </Button>
          </div>
        </div>
        <InkProgress thin pct={(counts.answered / Math.max(1, counts.total)) * 100} label="Questions answered" />
      </header>

      {showTimeWarning && (
        <div role="status" className="pp-rise mx-auto mt-3 rounded-full border border-[hsl(var(--marker)/0.6)] bg-[hsl(var(--marker)/0.12)] px-4 py-1.5 text-center font-mono text-xs uppercase tracking-[0.12em]">
          Time check: {formatTime(timeRemaining)} left.
        </div>
      )}

      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row">
        {/* Question navigation: the answer sheet */}
        <aside className="no-print border-b pp-hair px-4 py-4 sm:px-6 lg:sticky lg:top-[67px] lg:h-[calc(100svh-67px)] lg:w-[300px] lg:shrink-0 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:py-8">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Answer sheet</h3>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">
              <span className="text-foreground">{counts.answered}</span>/{counts.total} answered
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            {PALETTE_KEY.map((k) => (
              <span key={k.s} className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className={cn(
                    "pal-key",
                    k.s === "visited" && "shadow-[inset_0_0_0_1.5px_hsl(var(--foreground)/0.6)]",
                    k.s === "answered" && "bg-foreground shadow-none",
                    k.s === "marked_for_review" && "shadow-[inset_0_0_0_1.5px_hsl(var(--marker))]",
                  )}
                />
                {k.label}
              </span>
            ))}
          </div>
          <div className="mt-4 grid max-h-[8.5rem] grid-cols-8 gap-2 overflow-y-auto p-1 sm:grid-cols-12 lg:max-h-none lg:grid-cols-6 lg:gap-2.5 lg:overflow-visible">
            {questions.map((q, idx) => (
              <button
                key={q.id}
                onClick={() => store.goToQuestion(idx)}
                aria-current={idx === currentQuestionIndex ? "true" : undefined}
                aria-label={`Question ${q.questionNumber}`}
                data-s={questionStatuses[q.id] || "not_visited"}
                className="pal-bub"
              >
                <span>{q.questionNumber}</span>
              </button>
            ))}
          </div>
          <p className="mt-6 hidden font-mono text-[10px] uppercase leading-relaxed tracking-[0.14em] text-muted-foreground lg:block">
            Shortcuts: 1–4 pick an option · ← → previous / next
          </p>
        </aside>

        {/* Main Question Area */}
        <main className="flex-1 px-4 py-8 sm:px-8 lg:px-14 lg:py-14">
          <div className="mx-auto max-w-3xl">
            <AnimatePresence mode="wait" custom={direction} initial={false}>
              <motion.div key={currentQuestion.id} custom={direction} variants={QUESTION_MOTION} initial="enter" animate="center" exit="exit">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  {meta.map((m, i) => (
                    <span key={i} className="flex items-center gap-3">
                      {i > 0 && <span aria-hidden className="h-1 w-1 rounded-full bg-foreground/25" />}
                      <span className={i === 0 ? "text-primary" : undefined}>{m}</span>
                    </span>
                  ))}
                  {currentQuestion.negativeMarks > 0 && (
                    <span className="rounded-full border border-[hsl(var(--pen)/0.5)] px-2 py-0.5 pen-ink">-{currentQuestion.negativeMarks} for wrong</span>
                  )}
                </div>

                <div className="mt-7 flex gap-4 sm:gap-6">
                  <span className="shrink-0 font-serif-i text-5xl leading-[0.9] text-primary sm:text-6xl">
                    <span className="sr-only">Question </span>
                    {currentQuestion.questionNumber}.
                  </span>
                  <p className="whitespace-pre-wrap pt-1 text-lg leading-relaxed sm:text-xl">{currentQuestion.questionText}</p>
                </div>

                {/* Sub-parts display */}
                {currentQuestion.hasSubParts && currentQuestion.subParts && (
                  <div className="mt-6 space-y-3 border-l pp-hair pl-5 sm:ml-16">
                    <h4 className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Sub-parts</h4>
                    {currentQuestion.subParts.map((sp, i) => (
                      <p key={i} className="text-sm leading-relaxed">
                        <span className="font-serif-i text-base">({String.fromCharCode(97 + i)})</span> {sp.questionText}{" "}
                        <span className="text-muted-foreground">({sp.marks} mark{sp.marks > 1 ? "s" : ""})</span>
                      </p>
                    ))}
                  </div>
                )}

                {/* Answer Section */}
                <section className="mt-10 sm:ml-16" aria-label="Your answer">
                  <h3 className="mb-4 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Your answer</h3>

                  {isMCQType && currentQuestion.options && (
                    <RadioGroup value={(answers[currentQuestion.id] as string) || ""} onValueChange={(val) => store.setAnswer(currentQuestion.id, val)}>
                      <div className="space-y-2.5">
                        {currentQuestion.options.map((opt, i) => (
                          <label key={i} className="opt-row flex min-h-14 cursor-pointer items-center gap-4 rounded-xl px-3.5 py-3 sm:px-4">
                            <span className="relative shrink-0">
                              <RadioGroupItem value={String.fromCharCode(65 + i)} id={`opt-${i}`} className={bubbleClass} />
                              <span aria-hidden className={bubbleLetter}>
                                {String.fromCharCode(65 + i)}
                              </span>
                            </span>
                            <Label htmlFor={`opt-${i}`} className="flex-1 cursor-pointer text-base font-normal leading-relaxed">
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
                      placeholder="Your numerical answer"
                      value={(answers[currentQuestion.id] as string) || ""}
                      onChange={(e) => store.setAnswer(currentQuestion.id, e.target.value)}
                      className="h-16 max-w-xs rounded-none border-0 border-b-2 border-foreground/25 bg-transparent px-1 font-mono text-3xl shadow-none focus-visible:border-primary focus-visible:ring-0 focus-visible:ring-offset-0"
                    />
                  )}

                  {isMultipleCorrect && currentQuestion.options && (
                    <div className="space-y-2.5">
                      <p className="mb-2 text-sm text-muted-foreground">Select all correct options:</p>
                      {currentQuestion.options.map((opt, i) => {
                        const letter = String.fromCharCode(65 + i);
                        const selected = ((answers[currentQuestion.id] as string[]) || []).includes(letter);
                        return (
                          <label key={i} className="opt-row flex min-h-14 cursor-pointer items-center gap-4 rounded-xl px-3.5 py-3 sm:px-4">
                            <span className="relative shrink-0">
                              <Checkbox
                                checked={selected}
                                className={cn(bubbleClass, "rounded-full")}
                                onCheckedChange={(checked) => {
                                  const current = (answers[currentQuestion.id] as string[]) || [];
                                  if (checked) {
                                    store.setAnswer(currentQuestion.id, [...current, letter]);
                                  } else {
                                    store.setAnswer(currentQuestion.id, current.filter((c) => c !== letter));
                                  }
                                }}
                              />
                              <span aria-hidden className={bubbleLetter}>
                                {letter}
                              </span>
                            </span>
                            <span className="text-base leading-relaxed">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {isWrittenType && (
                    <div>
                      <p className="mb-4 text-sm text-muted-foreground">Write your answer on paper and photograph it, or type it below.</p>
                      <CameraCapture
                        questionId={currentQuestion.id}
                        existingImage={answerImages[currentQuestion.id]}
                        onCapture={(imageData) => {
                          store.setAnswerImage(currentQuestion.id, imageData);
                          void savePhoto(sessionId!, currentQuestion.id, imageData);
                        }}
                      />
                      <div className="mt-6">
                        <Label className="font-mono text-[11px] font-normal uppercase tracking-[0.14em] text-muted-foreground">Or type your answer</Label>
                        <textarea
                          className="mt-2 min-h-[160px] w-full resize-y rounded-xl border border-foreground/15 bg-[repeating-linear-gradient(to_bottom,transparent_0_31px,hsl(var(--foreground)/0.07)_31px_32px)] bg-[length:100%_32px] bg-local px-4 py-[6px] text-base leading-8 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15"
                          placeholder="Type your answer here..."
                          value={(answers[currentQuestion.id] as string) || ""}
                          onChange={(e) => store.setAnswer(currentQuestion.id, e.target.value)}
                        />
                      </div>
                    </div>
                  )}
                </section>
              </motion.div>
            </AnimatePresence>

            {/* Navigation Buttons */}
            <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t pp-hair pt-6 sm:ml-16">
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-11"
                  onClick={() => {
                    store.clearAnswer(currentQuestion.id);
                    void deletePhoto(sessionId!, currentQuestion.id);
                  }}
                >
                  <Eraser aria-hidden />
                  Clear
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-11 border-[hsl(var(--marker)/0.55)] hover:border-[hsl(var(--marker))] hover:bg-[hsl(var(--marker)/0.1)]"
                  onClick={() => store.markForReview(currentQuestion.id)}
                >
                  <Bookmark aria-hidden />
                  Mark for review
                </Button>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => store.prevQuestion()} disabled={currentQuestionIndex === 0}>
                  <ArrowLeft aria-hidden />
                  Previous
                </Button>
                <Button className="px-7" onClick={() => store.nextQuestion()} disabled={currentQuestionIndex === questions.length - 1}>
                  Next
                  <ArrowRight aria-hidden />
                </Button>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Submit Confirmation Dialog */}
      <Dialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <DialogContent>
          <DialogHeader>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Pens down?</p>
            <DialogTitle className="text-3xl font-semibold tracking-[-0.03em]">
              Hand in <span className="font-serif-i font-normal">your paper?</span>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <dl className="grid grid-cols-2 overflow-hidden rounded-xl border pp-hair">
              {[
                { n: counts.answered, l: "Answered", c: "text-foreground" },
                { n: counts.unanswered, l: "Unanswered", c: counts.unanswered > 0 ? "pen-ink" : "text-foreground" },
                { n: counts.marked, l: "Marked for Review", c: "text-foreground" },
                { n: counts.total, l: "Total", c: "text-muted-foreground" },
              ].map((x, i) => (
                <div key={x.l} className={cn("flex flex-col-reverse gap-1 p-4", i % 2 === 0 && "border-r pp-hair", i < 2 && "border-b pp-hair")}>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{x.l}</dt>
                  <dd className={cn("font-display text-4xl font-semibold tabular-nums tracking-[-0.04em]", x.c)}>{x.n}</dd>
                </div>
              ))}
            </dl>
            {counts.unanswered > 0 && (
              <p className="flex items-center gap-1.5 font-medium pen-ink">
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
