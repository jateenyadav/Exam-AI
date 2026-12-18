"use client";

import "@/components/paper/paper.css";
import "@/components/dashboard/dashboard.css";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useExamStore } from "@/lib/store/exam-store";
import {
  syllabusData,
  ExamMode,
  getChaptersForSubject,
} from "@/lib/syllabus";
import { clearPhotosKeepingHeldBack } from "@/lib/device/photos";
import { getExamPattern } from "@/lib/syllabus";
import { quickPattern, formatDuration } from "@/lib/quick";
import { buildDevicePaper, toExamQuestions } from "@/lib/device/paper";
import { device } from "@/lib/device/store";
import { subjectStyle } from "@/lib/subject-colors";
import { ArrowLeft, ArrowRight, Atom, Check, GraduationCap, Rocket, Timer, Trophy, Zap, type LucideIcon } from "lucide-react";
import { AppBar, Eyebrow, InkLoader, WRAP } from "@/components/paper/kit";
import { cn } from "@/lib/utils";

const steps = ["Exam", "Subject", "Chapters", "You"];

/** True when setup was reached by moving around inside ExamAce, so going back stays in the app.
 *  Opened directly (new tab, outside link, refresh), there is no ExamAce page behind it. */
function cameFromInsideApp(): boolean {
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (!nav) return false;
  return new URL(nav.name).pathname !== "/setup";
}

export default function SetupPage() {
  const router = useRouter();
  const { toast } = useToast();
  const store = useExamStore();
  const [step, setStep] = useState(0);
  // Each step gets its own browser history entry, so the phone/browser back button goes to the
  // previous step instead of leaving setup. `depth` counts the step entries pushed on this visit.
  const depthRef = useRef(0);
  function saveStep(n: number, depth: number, push: boolean) {
    const state = { ...window.history.state, setupStep: n, setupDepth: depth };
    if (push) window.history.pushState(state, "");
    else window.history.replaceState(state, "");
    depthRef.current = depth;
  }
  function goForward() {
    const next = step + 1;
    saveStep(next, depthRef.current + 1, true);
    setStep(next);
  }
  function goBack() {
    if (depthRef.current > 0) {
      window.history.back(); // the popstate listener below sets the step
    } else if (step > 0) {
      saveStep(step - 1, 0, false);
      setStep(step - 1);
    } else if (cameFromInsideApp()) {
      router.back();
    } else {
      router.push("/");
    }
  }
  useEffect(() => {
    // Furthest step the in-memory picks allow (they are lost on a hard reload).
    const reachable = !store.mode ? 0 : !store.subject ? 1 : !store.selectedChapters.length ? 2 : 3;
    const saved = window.history.state?.setupStep;
    let start = 0;
    if (typeof saved === "number") {
      // Came back here from the exam or results: reopen the step this entry was on.
      start = Math.min(saved, reachable);
      depthRef.current = start === saved ? window.history.state?.setupDepth ?? 0 : 0;
    } else if (new URLSearchParams(window.location.search).get("practice") && reachable >= 2) {
      // "Practice weak topics" from the dashboard pre-selects mode, subject and chapters:
      // jump straight to the chapter step so the student can review the picks.
      start = 2;
    }
    if (start !== saved) saveStep(start, depthRef.current, false);
    setStep(start);
    const onPop = (e: PopStateEvent) => {
      if (typeof e.state?.setupStep !== "number") return;
      depthRef.current = e.state.setupDepth ?? 0;
      setStep(e.state.setupStep);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [isLoading, setIsLoading] = useState(false);
  const [format, setFormat] = useState<"full" | "quick">("full");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("quick")) setFormat("quick");
  }, []);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingMessage, setLoadingMessage] = useState("");

  const [localName, setLocalName] = useState(store.studentName);
  useEffect(() => {
    const p = device.profile();
    if (p && !store.studentName) setLocalName(p.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [localEmail, setLocalEmail] = useState(store.studentEmail);
  const [localParentEmail, setLocalParentEmail] = useState(store.parentEmail);

  const modes: { key: ExamMode; label: string; desc: string; icon: LucideIcon }[] = [
    { key: "class11", label: "Class 11 CBSE", desc: "Board pattern", icon: GraduationCap },
    { key: "class12", label: "Class 12 CBSE", desc: "Board pattern", icon: Atom },
    { key: "jee_mains", label: "JEE Mains", desc: "NTA pattern", icon: Rocket },
    { key: "jee_advanced", label: "JEE Advanced", desc: "Advanced pattern", icon: Trophy },
  ];

  const subjects = store.mode
    ? Object.entries(syllabusData[store.mode].subjects).map(([key, val]) => ({
        key,
        name: val.name,
      }))
    : [];

  const chapters = store.mode && store.subject
    ? getChaptersForSubject(store.mode, store.subject)
    : [];

  const allSelected = chapters.length > 0 && store.selectedChapters.length === chapters.length;

  function toggleSelectAll() {
    if (allSelected) {
      store.setChapters([]);
    } else {
      store.setChapters(chapters.map((c) => c.name));
    }
  }

  function canProceed(): boolean {
    switch (step) {
      case 0: return !!store.mode;
      case 1: return !!store.subject;
      case 2: return store.selectedChapters.length > 0;
      // E-mail is optional (only used to send the report); if given it must look valid.
      case 3: return !!localName.trim() && (!localEmail.trim() || localEmail.includes("@"));
      default: return false;
    }
  }

  const pattern = store.mode && store.subject ? (format === "quick" ? quickPattern(store.mode) : getExamPattern(store.mode, store.subject)) : null;

  // Photos of older exams go, except answers still waiting to be marked.
  const clearOldPhotos = clearPhotosKeepingHeldBack;

  /** The server path (cloud history). Returns false when the server or its database can't be used. */
  async function startOnServer(): Promise<boolean> {
    const post = (url: string, body: unknown) =>
      fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const readError = async (res: Response, fallback: string) => {
      const err = await res.json().catch(() => ({}));
      return new Error(err.error || fallback);
    };

    // Creates (or reuses) this browser's secure session — the cookie identifies the student.
    const studentRes = await post("/api/session", { name: localName, email: localEmail, parentEmail: localParentEmail || undefined });
    if (!studentRes || studentRes.status >= 500) return false;
    if (!studentRes.ok) throw await readError(studentRes, "Couldn't start your session");

    setLoadingProgress(20);
    setLoadingMessage("Writing fresh questions for your chapters…");
    const createRes = await post("/api/generate-paper", { mode: store.mode, subject: store.subject, chapters: store.selectedChapters });
    if (!createRes || createRes.status >= 500) return false;
    if (!createRes.ok) throw await readError(createRes, "Failed to generate paper");
    const plan: { sessionId: string; sections: { index: number; name: string }[] } = await createRes.json();

    let done = 0;
    let serverFailed = false;
    const buildSection = async (index: number, name: string) => {
      for (let attempt = 0; attempt < 3; attempt++) {
        const res = await post("/api/generate-paper/section", { sessionId: plan.sessionId, index });
        if (res?.ok) break;
        if (res && res.status < 500 && res.status !== 429) throw await readError(res, `Couldn't build ${name}`);
        if (attempt === 2) {
          serverFailed = true;
          return;
        }
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      }
      done += 1;
      setLoadingProgress(20 + Math.round((done / plan.sections.length) * 70));
      setLoadingMessage(`${done} of ${plan.sections.length} sections ready (${name})`);
    };
    // Two sections at a time: faster, but gentle on the free AI rate limits.
    const queue = [...plan.sections];
    await Promise.all(
      [0, 1].map(async () => {
        for (let next = queue.shift(); next && !serverFailed; next = queue.shift()) await buildSection(next.index, next.name);
      }),
    );
    if (serverFailed) return false;

    const paperRes = await post("/api/generate-paper/start", { sessionId: plan.sessionId });
    if (!paperRes || paperRes.status >= 500) return false;
    if (!paperRes.ok) throw await readError(paperRes, "Failed to start the exam");
    const { sessionId, questions, duration } = await paperRes.json();

    setLoadingProgress(95);
    setLoadingMessage("Setting up the exam hall…");
    await clearOldPhotos(); // photos from an older exam
    store.initExam(sessionId, questions, duration);
    return true;
  }

  /** The device path: works without the database, and offline with the built-in question bank. */
  async function startOnDevice() {
    setLoadingProgress(15);
    setLoadingMessage(format === "quick" ? "Picking 10 questions…" : "Writing fresh questions for your chapters…");
    const session = await buildDevicePaper({
      mode: store.mode!,
      subject: store.subject!,
      chapters: store.selectedChapters,
      quick: format === "quick",
      onProgress: (done, total, name) => {
        setLoadingProgress(15 + Math.round((done / total) * 75));
        setLoadingMessage(total > 1 ? `${done} of ${total} sections ready (${name})` : "Questions ready");
      },
    });
    setLoadingProgress(95);
    setLoadingMessage("Setting up the exam hall…");
    await clearOldPhotos();
    store.initExam(session.id, toExamQuestions(session), session.duration);
  }

  async function handleStart() {
    if (!canProceed()) return;

    store.setStudentInfo(localName, localEmail, localParentEmail);
    device.saveProfile(localName, localEmail);
    setIsLoading(true);
    setLoadingProgress(5);
    setLoadingMessage("Saving your details…");

    try {
      // Quick 10 always runs on the device. Full papers try the server first (cloud history),
      // and fall back to the device if the server or its database is down.
      const onServer = format === "full" && (await startOnServer());
      if (!onServer) await startOnDevice();
      setLoadingProgress(100);
      setLoadingMessage("Ready. Good luck!");
      await new Promise((r) => setTimeout(r, 400));
      router.push("/exam");
    } catch (error) {
      toast({
        title: "Couldn't build the paper",
        description: error instanceof Error ? error.message : "Something went wrong",
        variant: "destructive",
      });
      setIsLoading(false);
      setLoadingProgress(0);
    }
  }

  if (isLoading) {
    return (
      <InkLoader
        eyebrow={format === "quick" ? "Quick 10" : "New paper"}
        title={
          <>
            Building <span className="font-serif-i font-normal">your paper</span>
          </>
        }
        message={loadingMessage}
        pct={loadingProgress}
        label="Paper building progress"
      />
    );
  }

  const heads: React.ReactNode[] = [
    <>
      Which exam are you <span className="font-serif-i font-normal">prepping for?</span>
    </>,
    <>
      Pick a <span className="font-serif-i font-normal">subject.</span>
    </>,
    <>
      Choose your <span className="font-serif-i font-normal">chapters.</span>
    </>,
    <>
      Last thing: <span className="font-serif-i font-normal">who&apos;s writing?</span>
    </>,
  ];
  const subs = [
    "You can switch any time.",
    `For ${store.mode ? syllabusData[store.mode].label : "your exam"}.`,
    "Only what you pick goes in the paper.",
    "Your name goes on the report. Email is optional.",
  ];
  const tile = (on: boolean) =>
    cn(
      "group relative flex w-full overflow-hidden rounded-2xl border text-left transition-[transform,background-color,border-color,box-shadow] duration-300 ease-[cubic-bezier(.22,1,.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[.99]",
      on
        ? "border-primary/70 bg-primary/[0.07] shadow-[0_24px_60px_-34px_hsl(var(--glow)/0.9)]"
        : "pp-hair bg-card/50 hover:-translate-y-0.5 hover:border-foreground/30",
    );
  const bubble = (on: boolean) => (
    <span
      aria-hidden
      data-state={on ? "checked" : "unchecked"}
      className="omr-fill grid h-7 w-7 shrink-0 place-items-center rounded-full shadow-[inset_0_0_0_1.5px_hsl(var(--foreground)/0.35)] data-[state=checked]:shadow-[inset_0_0_0_1.5px_hsl(var(--primary))]"
    >
      <Check className={cn("h-3.5 w-3.5 text-primary-foreground transition-transform duration-300", on ? "scale-100" : "scale-0")} strokeWidth={3} />
    </span>
  );

  return (
    <div className="flex min-h-[100svh] flex-col">
      <AppBar />

      <div className="pp-band flex-1">
        <div className={cn(WRAP, "max-w-[1080px] pb-12 pt-10 sm:pt-14")}>
          <nav aria-label="Setup steps">
            <ol className="flex items-start">
              {steps.map((s, i) => (
                <li key={s} className={cn("flex items-start", i < steps.length - 1 && "flex-1")}>
                  <span className="flex flex-col items-center gap-2">
                    <span
                      aria-current={i === step ? "step" : undefined}
                      className={cn(
                        "relative grid h-9 w-9 place-items-center rounded-full font-mono text-xs tabular-nums transition-[background-color,box-shadow,color] duration-500",
                        i < step
                          ? "bg-foreground text-background"
                          : i === step
                            ? "text-primary shadow-[inset_0_0_0_1.5px_hsl(var(--primary)),0_0_0_4px_hsl(var(--primary)/0.15),0_0_24px_hsl(var(--glow)/0.45)]"
                            : "text-muted-foreground shadow-[inset_0_0_0_1.5px_hsl(var(--foreground)/0.2)]",
                      )}
                    >
                      {i < step ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : `0${i + 1}`}
                    </span>
                    <span className={cn("font-mono text-[10px] uppercase tracking-[0.14em] sm:text-[11px]", i === step ? "text-foreground" : "text-muted-foreground")}>{s}</span>
                  </span>
                  {i < steps.length - 1 && (
                    <span aria-hidden className="relative mx-2 mt-[18px] h-px flex-1 bg-foreground/15 sm:mx-3">
                      <span
                        className="absolute inset-0 origin-left bg-primary transition-transform duration-700 ease-[cubic-bezier(.22,1,.36,1)]"
                        style={{ transform: `scaleX(${i < step ? 1 : 0})` }}
                      />
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>

          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -28 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="mt-12 sm:mt-16"
            >
              <Eyebrow n={`0${step + 1}`}>
                Step {step + 1} of {steps.length}
              </Eyebrow>
              <h1 className="mt-4 max-w-[18ch] text-balance text-[2.5rem] font-semibold leading-[0.98] tracking-[-0.045em] sm:text-6xl">{heads[step]}</h1>
              <p className="mt-4 text-muted-foreground">{subs[step]}</p>

              {step === 0 && (
                <div role="radiogroup" aria-label="Exam" className="mt-10 grid gap-3 sm:grid-cols-2 sm:gap-4">
                  {modes.map((m, i) => {
                    const on = store.mode === m.key;
                    return (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        key={m.key}
                        onClick={() => store.setMode(m.key)}
                        className={cn(tile(on), "min-h-[9rem] flex-col justify-between gap-6 p-5 sm:min-h-[11rem] sm:p-6")}
                      >
                        <span className="flex w-full items-start justify-between">
                          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">0{i + 1}</span>
                          {bubble(on)}
                        </span>
                        <span className="flex items-end gap-4">
                          <m.icon className={cn("h-7 w-7 shrink-0 transition-colors duration-300", on ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} strokeWidth={1.6} aria-hidden />
                          <span className="min-w-0">
                            <span className="block text-2xl font-semibold tracking-[-0.03em] sm:text-[1.7rem]">{m.label}</span>
                            <span className="mt-0.5 block font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{m.desc}</span>
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {step === 1 && (
                <div role="radiogroup" aria-label="Subject" className="mt-10 grid gap-3 sm:grid-cols-2 sm:gap-4">
                  {subjects.map((s, i) => {
                    const st = subjectStyle(s.key);
                    const on = store.subject === s.key;
                    return (
                      <div
                        key={s.key}
                        role="radio"
                        aria-checked={on}
                        tabIndex={0}
                        className={cn(tile(on), "cursor-pointer items-center gap-4 p-5")}
                        onClick={() => store.setSubject(s.key)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            store.setSubject(s.key);
                          }
                        }}
                      >
                        <span className="w-6 shrink-0 font-mono text-[11px] text-muted-foreground">0{i + 1}</span>
                        <st.icon className={cn("h-6 w-6 shrink-0", st.text)} strokeWidth={1.7} aria-hidden />
                        <h3 className="min-w-0 flex-1 text-xl font-semibold tracking-[-0.02em]">{s.name}</h3>
                        {bubble(on)}
                      </div>
                    );
                  })}
                </div>
              )}

              {step === 2 && (
                <div className="mt-10">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">
                      <span className="text-base font-semibold tracking-normal text-foreground tabular-nums">{store.selectedChapters.length}</span> of {chapters.length} picked
                    </p>
                    <Button variant="outline" size="sm" onClick={toggleSelectAll}>
                      {allSelected ? "Clear all" : "Pick all"}
                    </Button>
                  </div>
                  <div className="flex max-h-[28rem] flex-wrap gap-2 overflow-y-auto rounded-2xl border pp-hair bg-card/40 p-3 sm:gap-2.5 sm:p-5">
                    {chapters.map((ch) => {
                      const on = store.selectedChapters.includes(ch.name);
                      return (
                        <label
                          key={ch.id}
                          className={cn(
                            "inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border px-4 py-2 text-sm transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 active:scale-95",
                            on ? "border-primary/70 bg-primary/[0.09] text-foreground" : "pp-hair bg-background/60 text-foreground/85 hover:border-foreground/30",
                          )}
                        >
                          <Checkbox
                            checked={on}
                            onCheckedChange={() => store.toggleChapter(ch.name)}
                            className="h-[18px] w-[18px] rounded-full border-[1.5px] border-foreground/35 bg-transparent data-[state=checked]:scale-100"
                          />
                          {ch.name}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_380px] lg:gap-10">
                  <div>
                    <div role="radiogroup" aria-label="Paper type" className="mb-6 grid gap-3 sm:grid-cols-2">
                      {[
                        { key: "full" as const, icon: Timer, title: "Full paper", text: "The real pattern and timer" },
                        { key: "quick" as const, icon: Zap, title: "Quick 10", text: "10 MCQs in 10 minutes" },
                      ].map((f) => (
                        <button
                          key={f.key}
                          type="button"
                          role="radio"
                          aria-checked={format === f.key}
                          onClick={() => setFormat(f.key)}
                          className={cn(tile(format === f.key), "items-center gap-3 p-4")}
                        >
                          <f.icon className={cn("h-5 w-5 shrink-0", format === f.key ? "text-primary" : "text-muted-foreground")} strokeWidth={1.8} aria-hidden />
                          <span className="min-w-0 flex-1">
                            <span className="block text-lg font-semibold tracking-[-0.02em]">{f.title}</span>
                            <span className="block text-sm text-muted-foreground">{f.text}</span>
                          </span>
                          {bubble(format === f.key)}
                        </button>
                      ))}
                    </div>
                    <div className="space-y-6 rounded-2xl border pp-hair bg-card/40 p-5 sm:p-6">
                      <div>
                        <Label htmlFor="name" className="font-mono text-[11px] font-normal uppercase tracking-[0.14em] text-muted-foreground">
                          Your name *
                        </Label>
                        <Input
                          id="name"
                          value={localName}
                          onChange={(e) => setLocalName(e.target.value)}
                          placeholder="e.g. Aarav Sharma"
                          className="mt-2 h-12 text-base"
                        />
                      </div>
                      <div>
                        <Label htmlFor="email" className="font-mono text-[11px] font-normal uppercase tracking-[0.14em] text-muted-foreground">
                          Email (optional, for your report)
                        </Label>
                        <Input
                          id="email"
                          type="email"
                          value={localEmail}
                          onChange={(e) => setLocalEmail(e.target.value)}
                          placeholder="your.email@example.com"
                          className="mt-2 h-12 text-base"
                        />
                      </div>
                      <div>
                        <Label htmlFor="parentEmail" className="font-mono text-[11px] font-normal uppercase tracking-[0.14em] text-muted-foreground">
                          Parent or teacher email (optional)
                        </Label>
                        <Input
                          id="parentEmail"
                          type="email"
                          value={localParentEmail}
                          onChange={(e) => setLocalParentEmail(e.target.value)}
                          placeholder="parent.email@example.com"
                          className="mt-2 h-12 text-base"
                        />
                        <p className="mt-2 text-xs text-muted-foreground">They get a copy of the results too.</p>
                      </div>
                    </div>
                  </div>

                  <aside className="sheet self-start rounded-[6px] p-6 pl-16" style={{ ["--r" as string]: "1deg" }} aria-label="Your paper">
                    <div className="flex items-start justify-between gap-3">
                      <p className="muted font-mono text-[10px] uppercase tracking-[0.16em]">Your paper</p>
                      <span className="xp-mark px-1 font-mono text-xs font-medium">50–200 XP</span>
                    </div>
                    <p className="mt-3 font-serif-i text-[2rem] leading-tight">
                      {store.mode && store.subject ? syllabusData[store.mode].subjects[store.subject]?.name : "Your subject"}
                    </p>
                    <dl className="mt-6 space-y-3 text-sm">
                      {[
                        ["Mode", store.mode ? syllabusData[store.mode].label : "–"],
                        ["Chapters", `${store.selectedChapters.length} selected`],
                        ["Questions", pattern ? String(pattern.sections.reduce((n, x) => n + x.questionCount, 0)) : "–"],
                        ["Time", pattern ? formatDuration(pattern.duration) : "–"],
                      ].map(([k, v]) => (
                        <div key={k} className="flex items-baseline gap-2">
                          <dt className="muted shrink-0">{k}</dt>
                          <span aria-hidden className="mb-1 flex-1 border-b border-dotted border-[hsl(225_20%_30%/0.35)]" />
                          <dd className="text-right font-medium">{v}</dd>
                        </div>
                      ))}
                    </dl>
                    <p className="muted mt-6 border-t border-dashed border-[hsl(45_12%_80%)] pt-3 font-mono text-[10px] uppercase tracking-[0.14em]">
                      {format === "quick" ? "Quick 10 · marked on this device" : "Full paper · marked by the red pen"}
                    </p>
                  </aside>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="sticky bottom-0 z-30 border-t pp-hair bg-background/80 backdrop-blur-xl">
        <div className={cn(WRAP, "flex max-w-[1080px] items-center justify-between gap-3 py-3 sm:py-4")}>
          <Button variant="outline" size="lg" className="px-5 sm:px-6" onClick={goBack}>
            <ArrowLeft aria-hidden />
            Back
          </Button>

          {step < 3 ? (
            <Button size="lg" className="px-8" onClick={goForward} disabled={!canProceed()}>
              Next
              <ArrowRight aria-hidden />
            </Button>
          ) : (
            <Button size="lg" className="px-6" onClick={handleStart} disabled={!canProceed()}>
              {format === "quick" ? "Start Quick 10" : "Build my paper"}
              <ArrowRight aria-hidden />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
