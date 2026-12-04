"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { SiteHeader } from "@/components/brand/site-header";
import { subjectStyle } from "@/lib/subject-colors";
import { ArrowLeft, ArrowRight, Atom, Check, GraduationCap, Rocket, Star, Timer, Trophy, Zap, type LucideIcon } from "lucide-react";
import { XpBar } from "@/components/clay/xp-bar";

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

  const modes: { key: ExamMode; label: string; desc: string; icon: LucideIcon; tile: string }[] = [
    { key: "class11", label: "Class 11 CBSE", desc: "Board pattern", icon: GraduationCap, tile: "bg-tone-sky shadow-[0_5px_0_hsl(var(--sky-fg))]" },
    { key: "class12", label: "Class 12 CBSE", desc: "Board pattern", icon: Atom, tile: "bg-tone-teal shadow-[0_5px_0_hsl(var(--teal-fg))]" },
    { key: "jee_mains", label: "JEE Mains", desc: "NTA pattern", icon: Rocket, tile: "bg-tone-pink shadow-[0_5px_0_hsl(var(--pink-fg))]" },
    { key: "jee_advanced", label: "JEE Advanced", desc: "Advanced pattern", icon: Trophy, tile: "bg-tone-amber shadow-[0_5px_0_hsl(var(--amber-fg))]" },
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
      <div className="min-h-screen flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full mx-4"
        >
          <Card>
            <CardContent className="p-8 text-center" aria-live="polite">
              <div aria-hidden className="mb-6 flex items-end justify-center gap-2">
                {["bg-tone-sky", "bg-tone-pink", "bg-tone-lemon", "bg-tone-green"].map((c, i) => (
                  <span key={c} className={`h-5 w-5 animate-bounce rounded-lg ${c} shadow-[inset_0_2px_0_hsl(0_0%_100%/0.4)]`} style={{ animationDelay: `${i * 0.12}s` }} />
                ))}
              </div>
              <h2 className="mb-2 text-2xl font-extrabold">Building your paper</h2>
              <p className="mb-6 text-sm text-muted-foreground">{loadingMessage}</p>
              <XpBar pct={loadingProgress} label="Paper building progress" />
              <p className="mt-3 text-sm font-semibold text-muted-foreground">{loadingProgress}%</p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />

      <div className="container mx-auto max-w-3xl px-4 py-8">
        <nav aria-label="Setup steps" className="clay mb-8 p-4 sm:p-5">
          <ol className="relative grid grid-cols-4">
            <span aria-hidden className="clay-well absolute left-[12.5%] right-[12.5%] top-[18px] h-2 rounded-full" />
            <motion.span
              aria-hidden
              className="absolute left-[12.5%] top-[18px] h-2 rounded-full bg-tone-green"
              animate={{ width: `${(step / (steps.length - 1)) * 75}%` }}
              transition={{ type: "spring", stiffness: 120, damping: 18 }}
            />
            {steps.map((s, i) => (
              <li key={s} className="relative flex flex-col items-center gap-1.5">
                <motion.span
                  aria-current={i === step ? "step" : undefined}
                  animate={{ scale: i === step ? 1.12 : 1 }}
                  transition={{ type: "spring", stiffness: 300, damping: 15 }}
                  className={`flex h-11 w-11 items-center justify-center rounded-full font-display font-extrabold ${
                    i < step
                      ? "bg-tone-green text-ink shadow-[0_3px_0_hsl(var(--green-fg))]"
                      : i === step
                        ? "bg-primary text-primary-foreground shadow-[0_3px_0_hsl(var(--primary-edge))] ring-4 ring-primary/20"
                        : "bg-card text-muted-foreground shadow-[0_3px_0_hsl(var(--clay-edge))] ring-2 ring-border"
                  }`}
                >
                  {i < step ? <Check className="h-5 w-5" strokeWidth={3} aria-hidden /> : i + 1}
                </motion.span>
                <span className={`text-xs font-bold sm:text-sm ${i === step ? "text-foreground" : "text-muted-foreground"}`}>{s}</span>
              </li>
            ))}
          </ol>
        </nav>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 30, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -30, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 220, damping: 24 }}
          >
            {step === 0 && (
              <div>
                <h1 className="mb-1 text-3xl font-extrabold">Which exam are you prepping for?</h1>
                <p className="mb-6 text-muted-foreground">You can switch any time.</p>
                <div role="radiogroup" aria-label="Exam" className="grid gap-4 sm:grid-cols-2">
                  {modes.map((m) => {
                    const on = store.mode === m.key;
                    return (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        key={m.key}
                        onClick={() => store.setMode(m.key)}
                        className={`group relative flex items-center gap-4 rounded-[1.6rem] p-5 text-left text-ink transition-transform duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring active:translate-y-1 ${m.tile} ${on ? "ring-4 ring-foreground/80 ring-offset-2 ring-offset-background" : ""}`}
                      >
                        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/25 shadow-[inset_0_2px_0_hsl(0_0%_100%/0.35)]">
                          <m.icon className="wiggle h-7 w-7" strokeWidth={2.2} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-display text-xl font-extrabold">{m.label}</span>
                          <span className="block text-sm font-semibold opacity-80">{m.desc}</span>
                        </span>
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-card text-foreground transition-transform duration-300 ${on ? "scale-100" : "scale-0"}`} aria-hidden>
                          <Check className="h-4 w-4" strokeWidth={3} />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 1 && (
              <div>
                <h1 className="mb-1 text-3xl font-extrabold">Pick a subject</h1>
                <p className="mb-6 text-muted-foreground">
                  For {store.mode && syllabusData[store.mode].label}
                </p>
                <div role="radiogroup" aria-label="Subject" className="grid gap-4 sm:grid-cols-2">
                  {subjects.map((s) => {
                    const st = subjectStyle(s.key);
                    return (
                      <Card
                        key={s.key}
                        role="radio"
                        aria-checked={store.subject === s.key}
                        tabIndex={0}
                        className={`lift group cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring ${
                          store.subject === s.key ? `border-2 ring-4 ${st.ring}` : "border-2 border-transparent"
                        }`}
                        onClick={() => store.setSubject(s.key)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            store.setSubject(s.key);
                          }
                        }}
                      >
                        <CardContent className="flex items-center gap-4 p-5">
                          <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${st.tile}`}>
                            <st.icon className="wiggle h-6 w-6" aria-hidden />
                          </span>
                          <h3 className="min-w-0 flex-1 text-xl font-extrabold">{s.name}</h3>
                          {store.subject === s.key && (
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground" aria-label="Selected">
                              <Check className="h-3.5 w-3.5" aria-hidden />
                            </span>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <h1 className="mb-1 text-3xl font-extrabold">Choose your chapters</h1>
                <p className="mb-5 text-muted-foreground">Only what you pick goes in the paper.</p>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <span className="rounded-full bg-foreground px-3.5 py-1.5 text-sm font-bold text-background">
                    {store.selectedChapters.length} of {chapters.length} picked
                  </span>
                  <Button variant="outline" size="sm" onClick={toggleSelectAll}>
                    {allSelected ? "Clear all" : "Pick all"}
                  </Button>
                </div>
                <Card>
                  <CardContent className="flex max-h-[26rem] flex-wrap gap-2.5 overflow-y-auto p-4 sm:p-5">
                    {chapters.map((ch) => {
                      const on = store.selectedChapters.includes(ch.name);
                      return (
                        <label
                          key={ch.id}
                          className={`inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border-2 px-4 py-2 text-sm font-semibold transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 active:scale-95 ${
                            on ? "border-primary bg-secondary text-secondary-foreground" : "border-border bg-background hover:border-input"
                          }`}
                        >
                          <Checkbox checked={on} onCheckedChange={() => store.toggleChapter(ch.name)} />
                          {ch.name}
                        </label>
                      );
                    })}
                  </CardContent>
                </Card>
              </div>
            )}

            {step === 3 && (
              <div>
                <h1 className="mb-1 text-3xl font-extrabold">Last thing: who&apos;s playing?</h1>
                <p className="mb-6 text-muted-foreground">
                  Your name goes on the report. Email is optional.
                </p>
                <div role="radiogroup" aria-label="Paper type" className="mb-4 grid gap-3 sm:grid-cols-2">
                  {[
                    { key: "full" as const, icon: Timer, title: "Full paper", text: "The real pattern and timer", tile: "bg-tone-sky" },
                    { key: "quick" as const, icon: Zap, title: "Quick 10", text: "10 MCQs in 10 minutes", tile: "bg-tone-pink" },
                  ].map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      role="radio"
                      aria-checked={format === f.key}
                      onClick={() => setFormat(f.key)}
                      className={`lift group flex items-center gap-3 rounded-[1.4rem] border-2 bg-card p-4 text-left shadow-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring ${format === f.key ? "border-primary ring-4 ring-primary/15" : "border-transparent"}`}
                    >
                      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-ink ${f.tile}`}>
                        <f.icon className="wiggle h-5 w-5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-lg font-extrabold">{f.title}</span>
                        <span className="block text-sm text-muted-foreground">{f.text}</span>
                      </span>
                      <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform ${format === f.key ? "scale-100" : "scale-0"}`} aria-hidden>
                        <Check className="h-4 w-4" strokeWidth={3} />
                      </span>
                    </button>
                  ))}
                </div>
                <Card>
                  <CardContent className="p-6 space-y-4">
                    <div>
                      <Label htmlFor="name" className="font-bold">Your name *</Label>
                      <Input
                        id="name"
                        value={localName}
                        onChange={(e) => setLocalName(e.target.value)}
                        placeholder="e.g. Aarav Sharma"
                        className="mt-1.5"
                      />
                    </div>
                    <div>
                      <Label htmlFor="email" className="font-bold">Email (optional, for your report)</Label>
                      <Input
                        id="email"
                        type="email"
                        value={localEmail}
                        onChange={(e) => setLocalEmail(e.target.value)}
                        placeholder="your.email@example.com"
                        className="mt-1.5"
                      />
                    </div>
                    <div>
                      <Label htmlFor="parentEmail" className="font-bold">Parent or teacher email (optional)</Label>
                      <Input
                        id="parentEmail"
                        type="email"
                        value={localParentEmail}
                        onChange={(e) => setLocalParentEmail(e.target.value)}
                        placeholder="parent.email@example.com"
                        className="mt-1.5"
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        They get a copy of the results too.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card className="mt-4 bg-[linear-gradient(150deg,hsl(var(--card))_40%,hsl(var(--lemon-soft)))]">
                  <CardHeader className="flex-row items-center justify-between space-y-0">
                    <CardTitle className="text-xl">Your paper</CardTitle>
                    <span className="inline-flex items-center gap-1 rounded-full bg-tone-lemon px-3 py-1 text-sm font-bold text-ink">
                      <Star className="h-3.5 w-3.5 fill-current" aria-hidden />
                      50–200 XP
                    </span>
                  </CardHeader>
                  <CardContent className="text-sm space-y-2">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Mode</span>
                      <span className="font-medium">{store.mode && syllabusData[store.mode].label}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Subject</span>
                      <span className="font-medium">
                        {store.mode && store.subject && syllabusData[store.mode].subjects[store.subject]?.name}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Chapters</span>
                      <span className="font-medium">{store.selectedChapters.length} selected</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Questions</span>
                      <span className="font-medium">{pattern ? pattern.sections.reduce((n, x) => n + x.questionCount, 0) : "–"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Time</span>
                      <span className="font-medium">{pattern ? formatDuration(pattern.duration) : "–"}</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="mt-8 flex items-center justify-between">
          <Button
            variant="outline"
            size="lg"
            className="px-6"
            onClick={goBack}
          >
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
