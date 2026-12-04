/**
 * Mark a paper kept on this device. MCQ, integer and multi-correct answers are marked here,
 * exactly like the server does. Written answers go to /api/guest/grade (AI); if that can't be
 * reached, their marks are held back and the model answer is shown instead.
 */
import { mapLimit } from "@/lib/exam";
import {
  evaluateInteger,
  evaluateMCQ,
  evaluateMultipleCorrect,
  fallbackReport,
  type Breakdown,
  type EvaluationResult,
} from "@/lib/evaluator/objective";
import { device, type DeviceGrade, type DeviceQuestion, type DeviceResult, type DeviceSession } from "./store";

export const HELD_BACK = "This answer couldn't be marked automatically right now (offline or the AI is busy). Marks held back; compare it with the model answer below.";

async function post<T>(url: string, body: unknown, timeoutMs: number): Promise<T | null> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctrl.signal });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Objective questions: pure, no network. Returns null for written questions. */
export function gradeObjective(q: DeviceQuestion, answer: string | string[] | undefined): EvaluationResult | null {
  const text = Array.isArray(answer) ? JSON.stringify(answer) : answer ?? "";
  switch (q.type) {
    case "mcq":
    case "assertion_reason":
      return evaluateMCQ(text, q.correctAnswer, q.marks, q.negativeMarks);
    case "integer":
      return evaluateInteger(text, q.correctAnswer, q.marks);
    case "multiple_correct":
      return evaluateMultipleCorrect(Array.isArray(answer) ? answer : [], q.correctAnswer.split(",").map((a) => a.trim()), q.marks, q.negativeMarks);
    default:
      return null;
  }
}

export function attempted(answer: string | string[] | undefined, hasPhoto: boolean) {
  if (hasPhoto) return true;
  if (Array.isArray(answer)) return answer.length > 0;
  return Boolean(answer && answer.trim());
}

/** Section and chapter totals, the same way the server adds them up. */
export function tally(questions: DeviceQuestion[], grades: DeviceGrade[], totalMarks: number) {
  const sectionBreakdown: Breakdown = {};
  const chapterBreakdown: Breakdown = {};
  const weak = new Set<string>();
  let total = 0;
  questions.forEach((q, i) => {
    const g = grades[i];
    sectionBreakdown[q.section] ??= { total: 0, obtained: 0 };
    chapterBreakdown[q.chapterName] ??= { total: 0, obtained: 0, questions: 0 };
    sectionBreakdown[q.section].total += q.marks;
    chapterBreakdown[q.chapterName].total += q.marks;
    chapterBreakdown[q.chapterName].questions! += 1;
    sectionBreakdown[q.section].obtained += Math.max(0, g.marksAwarded);
    chapterBreakdown[q.chapterName].obtained += Math.max(0, g.marksAwarded);
    total += g.marksAwarded;
    if (!g.isCorrect && (g.answerText || g.hasImage)) weak.add(q.chapterName);
  });
  const marksObtained = Math.max(0, total);
  const percentage = totalMarks > 0 ? (marksObtained / totalMarks) * 100 : 0;
  return { sectionBreakdown, chapterBreakdown, weakChapters: Array.from(weak), marksObtained, percentage };
}

export async function gradeDeviceSession(s: DeviceSession, photos: Record<string, string>, onProgress?: (done: number, total: number) => void): Promise<DeviceSession> {
  if (s.result) return s;
  let done = 0;
  const grades = await mapLimit(s.questions, 3, async (q): Promise<DeviceGrade> => {
    const answer = s.answers[q.id];
    const photo = photos[q.id];
    const answerText = answer === undefined ? null : Array.isArray(answer) ? JSON.stringify(answer) : answer;
    const base = { questionId: q.id, answerText: answerText && answerText !== "[]" ? answerText : null, hasImage: Boolean(photo) };
    let r: EvaluationResult;
    if (!attempted(answer, Boolean(photo))) {
      r = { marksAwarded: 0, isCorrect: false, feedback: "Not attempted", modelAnswer: q.correctAnswer };
    } else {
      const objective = gradeObjective(q, answer);
      if (objective) r = objective;
      else {
        const out = await post<{ result: EvaluationResult }>(
          "/api/guest/grade",
          {
            questionText: q.questionText,
            correctAnswer: q.correctAnswer,
            solution: q.solution,
            marks: q.marks,
            questionType: q.type,
            answerText: typeof answer === "string" && answer.trim() ? answer.slice(0, 5000) : undefined,
            image: photo || undefined,
          },
          58_000,
        );
        r = out?.result ?? { marksAwarded: 0, isCorrect: false, feedback: HELD_BACK, modelAnswer: q.solution || q.correctAnswer };
      }
    }
    done += 1;
    onProgress?.(done, s.questions.length);
    return { ...base, isCorrect: r.isCorrect, marksAwarded: r.marksAwarded, aiFeedback: r.feedback, modelAnswer: r.modelAnswer };
  });

  const t = tally(s.questions, grades, s.totalMarks);
  const reportBody = { mode: s.mode, subject: s.subject, totalMarks: s.totalMarks, marksObtained: t.marksObtained, sectionBreakdown: t.sectionBreakdown, chapterBreakdown: t.chapterBreakdown, weakChapters: t.weakChapters };
  // A Quick 10 is too short for an AI report; the plain one is enough.
  const ai = s.quick ? null : await post<{ report: Omit<DeviceResult, "totalMarks" | "marksObtained" | "percentage" | "sectionBreakdown" | "chapterBreakdown"> }>("/api/guest/report", reportBody, 45_000);
  const report = ai?.report ?? fallbackReport(t.percentage, t.weakChapters);

  const result: DeviceResult = {
    totalMarks: s.totalMarks,
    marksObtained: t.marksObtained,
    percentage: t.percentage,
    sectionBreakdown: t.sectionBreakdown,
    chapterBreakdown: t.chapterBreakdown,
    strengths: report.strengths,
    weaknesses: report.weaknesses,
    recommendations: report.recommendations,
    estimatedGrade: report.estimatedGrade,
  };

  // Mistake notebook: attempted-but-wrong questions become flashcards.
  device.addCards(
    s.questions
      .filter((q, i) => !grades[i].isCorrect && (grades[i].answerText || grades[i].hasImage))
      .map((q) => ({
        questionId: q.id,
        sessionId: s.id,
        mode: s.mode,
        subject: s.subject,
        chapterName: q.chapterName,
        type: q.type,
        questionText: q.questionText,
        options: q.options ?? null,
        correctAnswer: q.correctAnswer,
        solution: q.solution,
      })),
  );

  const graded: DeviceSession = { ...s, status: "completed", graded: grades, result };
  device.saveSession(graded);
  return graded;
}

/** Answers whose marks were held back (offline or AI busy) — they can be marked again later. */
export function heldBack(s: DeviceSession) {
  return s.graded.filter((g) => g.aiFeedback === HELD_BACK);
}

/** Mark held-back written answers again and update the totals. Returns the session (unchanged if still offline). */
export async function regradeHeldBack(s: DeviceSession, photos: Record<string, string>): Promise<DeviceSession> {
  const pending = new Set(heldBack(s).map((g) => g.questionId));
  if (!pending.size || !s.result) return s;
  const grades = await mapLimit(s.graded, 3, async (g): Promise<DeviceGrade> => {
    if (!pending.has(g.questionId)) return g;
    const q = s.questions.find((x) => x.id === g.questionId)!;
    // The photo may be gone (cleared by a newer paper): then there is nothing new to mark.
    if (!g.answerText && !photos[q.id]) return g;
    const out = await post<{ result: EvaluationResult }>(
      "/api/guest/grade",
      { questionText: q.questionText, correctAnswer: q.correctAnswer, solution: q.solution, marks: q.marks, questionType: q.type, answerText: g.answerText ?? undefined, image: photos[q.id] || undefined },
      58_000,
    );
    if (!out?.result || out.result.feedback.startsWith("This answer couldn't be evaluated")) return g;
    return { ...g, isCorrect: out.result.isCorrect, marksAwarded: out.result.marksAwarded, aiFeedback: out.result.feedback, modelAnswer: out.result.modelAnswer };
  });
  const t = tally(s.questions, grades, s.totalMarks);
  const updated: DeviceSession = {
    ...s,
    graded: grades,
    result: { ...s.result, marksObtained: t.marksObtained, percentage: t.percentage, sectionBreakdown: t.sectionBreakdown, chapterBreakdown: t.chapterBreakdown },
  };
  device.saveSession(updated);
  return updated;
}
