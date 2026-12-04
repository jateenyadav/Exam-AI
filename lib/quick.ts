import type { ExamMode, ExamPattern } from "@/lib/syllabus";

/**
 * Quick 10: ten MCQs in ten minutes, marked the same way as the real exam
 * (JEE: +4 / −1, CBSE: 1 mark, no negative marking).
 */
export function quickPattern(mode: ExamMode): ExamPattern {
  const jee = mode === "jee_mains" || mode === "jee_advanced";
  return {
    totalMarks: jee ? 40 : 10,
    duration: 600,
    sections: [
      {
        name: "Quick 10",
        code: "quick",
        questionCount: 10,
        marksPerQuestion: jee ? 4 : 1,
        type: "mcq",
        negativeMarks: jee ? 1 : 0,
        hasInternalChoice: false,
        hasSubParts: false,
      },
    ],
  };
}

/** "3 hours", "10 minutes", "1 hour 30 minutes". */
export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  const parts = [h ? `${h} hour${h === 1 ? "" : "s"}` : "", m ? `${m} minute${m === 1 ? "" : "s"}` : ""].filter(Boolean);
  return parts.join(" ") || "0 minutes";
}
