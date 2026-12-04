/**
 * Build a paper that lives on this device. Each section is asked from the server
 * (/api/guest/section: AI, or the bank there); if the server can't be reached, the
 * built-in question bank in this browser fills it, so practice works offline too.
 */
import { planSections, shapeSection, type ShapedQuestion } from "@/lib/paper-generator/shape";
import { quickPattern } from "@/lib/quick";
import { getExamPattern, type ExamMode } from "@/lib/syllabus";
import { device, newId, type DeviceSession } from "./store";

export class PaperRequestError extends Error {}

async function fromServer(body: object, timeoutMs: number): Promise<ShapedQuestion[] | null> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch("/api/guest/section", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctrl.signal });
    // A bad request is our bug or a bad pick: say so instead of hiding it behind the bank.
    if (res.status === 400) {
      const err = await res.json().catch(() => ({}));
      throw new PaperRequestError(err.error || "That paper couldn't be built");
    }
    if (!res.ok) return null;
    const data = (await res.json()) as { questions?: ShapedQuestion[] };
    return Array.isArray(data.questions) && data.questions.length ? data.questions : null;
  } catch (e) {
    if (e instanceof PaperRequestError) throw e;
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function buildDevicePaper(opts: {
  mode: ExamMode;
  subject: string;
  chapters: string[];
  quick?: boolean;
  onProgress?: (done: number, total: number, sectionName: string) => void;
}): Promise<DeviceSession> {
  const quick = Boolean(opts.quick);
  const pattern = quick ? quickPattern(opts.mode) : getExamPattern(opts.mode, opts.subject);
  const plan = planSections(pattern);
  const sources = new Set<"ai" | "bank">();
  const perSection: ShapedQuestion[][] = new Array(plan.length);
  let done = 0;
  const usedBank = new Set<string>();

  const build = async (i: number) => {
    const { section, startNumber } = plan[i];
    let qs = await fromServer({ mode: opts.mode, subject: opts.subject, chapters: opts.chapters, index: i, quick }, 55_000);
    if (qs) sources.add("ai");
    else {
      sources.add("bank");
      // The bank is large, so it loads only when it's needed.
      const { getLocalQuestions } = await import("@/lib/paper-generator/question-bank");
      qs = shapeSection(getLocalQuestions(opts.mode, opts.subject, opts.chapters, section, usedBank), section, opts.chapters, startNumber, true);
    }
    perSection[i] = qs;
    done += 1;
    opts.onProgress?.(done, plan.length, section.name);
  };
  // Two sections at a time, like the server path.
  const queue = plan.map((_, i) => i);
  await Promise.all([0, 1].map(async () => {
    for (let i = queue.shift(); i !== undefined; i = queue.shift()) await build(i);
  }));

  const now = new Date().toISOString();
  const session: DeviceSession = {
    id: newId(),
    mode: opts.mode,
    subject: opts.subject,
    chapters: opts.chapters,
    quick,
    totalMarks: pattern.totalMarks,
    duration: pattern.duration,
    createdAt: now,
    startTime: now,
    status: "active",
    questions: perSection.flat().map((q) => ({ ...q, id: newId("q_") })),
    answers: {},
    photoIds: [],
    graded: [],
    result: null,
    source: sources.size === 2 ? "mixed" : sources.has("ai") ? "ai" : "bank",
  };
  device.saveSession(session);
  return session;
}

/** What the exam room needs (no answers or solutions). */
export function toExamQuestions(s: DeviceSession) {
  return s.questions.map((q) => ({
    id: q.id,
    questionNumber: q.questionNumber,
    section: q.section,
    type: q.type,
    questionText: q.questionText,
    options: q.options ?? null,
    marks: q.marks,
    negativeMarks: q.negativeMarks,
    chapterName: q.chapterName,
    difficulty: q.difficulty,
    hasSubParts: q.hasSubParts,
    subParts: q.subParts ?? null,
  }));
}
