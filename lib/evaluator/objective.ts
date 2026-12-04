/**
 * Pure scoring helpers with no AI or server imports, so the browser can mark objective
 * questions too (device mode and offline practice).
 */
export interface EvaluationResult {
  marksAwarded: number;
  isCorrect: boolean;
  feedback: string;
  modelAnswer: string;
}

// ---------------------------------------------------------------- objective
// Pure, deterministic scoring — no AI involved, fully unit-tested.

export function evaluateMCQ(studentAnswer: string, correctAnswer: string, marks: number, negativeMarks: number): EvaluationResult {
  const norm = (s: string) => s.trim().toUpperCase().replace(/[^A-D0-9]/g, "");
  const attempted = norm(studentAnswer).length > 0;
  const isCorrect = attempted && norm(studentAnswer) === norm(correctAnswer);
  return {
    marksAwarded: isCorrect ? marks : attempted ? -negativeMarks : 0,
    isCorrect,
    feedback: isCorrect
      ? "Correct answer!"
      : attempted
        ? `Incorrect. You selected ${studentAnswer.trim()}, the correct answer is ${correctAnswer}.`
        : "Not attempted.",
    modelAnswer: correctAnswer,
  };
}

export function evaluateMultipleCorrect(studentAnswers: string[], correctAnswers: string[], marks: number, negativeMarks: number): EvaluationResult {
  const norm = (xs: string[]) => Array.from(new Set(xs.map((a) => a.trim().toUpperCase()).filter(Boolean))).sort();
  const picked = norm(studentAnswers);
  const correct = norm(correctAnswers);

  const allCorrect = picked.length === correct.length && picked.every((a, i) => a === correct[i]);
  const hasWrong = picked.some((a) => !correct.includes(a));

  let awarded = 0;
  if (allCorrect) awarded = marks;
  else if (hasWrong) awarded = -negativeMarks;
  else if (picked.length > 0) awarded = Math.floor((picked.length / correct.length) * marks); // partial: subset of correct options

  return {
    marksAwarded: awarded,
    isCorrect: allCorrect,
    feedback: allCorrect
      ? "All correct options selected!"
      : picked.length === 0
        ? "Not attempted."
        : `Correct options: ${correct.join(", ")}. You selected: ${picked.join(", ")}.`,
    modelAnswer: correct.join(", "),
  };
}

export function evaluateInteger(studentAnswer: string, correctAnswer: string, marks: number): EvaluationResult {
  const student = Number.parseFloat(studentAnswer);
  const correct = Number.parseFloat(correctAnswer);
  const attempted = studentAnswer.trim().length > 0;
  const isCorrect = attempted && Number.isFinite(student) && Number.isFinite(correct) && Math.abs(student - correct) < 0.01;
  return {
    marksAwarded: isCorrect ? marks : 0,
    isCorrect,
    feedback: isCorrect ? "Correct!" : attempted ? `Incorrect. Your answer: ${studentAnswer.trim()}, correct answer: ${correctAnswer}.` : "Not attempted.",
    modelAnswer: correctAnswer,
  };
}

/** AI-awarded marks are untrusted: clamp to [0, max] and round to the nearest half mark. */
export function clampMarks(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, Math.round(value * 2) / 2));
}

export type Breakdown = Record<string, { total: number; obtained: number; questions?: number }>;

export function gradeFromPercentage(pct: number): string {
  if (pct >= 90) return "A1";
  if (pct >= 80) return "A2";
  if (pct >= 70) return "B1";
  if (pct >= 60) return "B2";
  if (pct >= 50) return "C1";
  if (pct >= 40) return "C2";
  return "Needs improvement";
}


/** The report used when the AI can't write one (no key, offline, or it failed). */
export function fallbackReport(pct: number, weakChapters: string[]) {
  return {
    strengths: pct >= 75 ? ["Strong score overall", "Most answers were right"] : pct >= 50 ? ["You got more than half right"] : ["You finished the paper"],
    weaknesses: weakChapters.length ? weakChapters.slice(0, 5).map((c) => `Lost marks in ${c}`) : ["No weak chapters this time"],
    recommendations: [
      ...weakChapters.slice(0, 3).map((c) => `Revise ${c} and redo its questions`),
      "Read the model answer for every question you got wrong",
      "Review your mistake flashcards tomorrow",
      "Take a timed paper again in two days",
    ],
    estimatedGrade: gradeFromPercentage(pct),
  };
}
