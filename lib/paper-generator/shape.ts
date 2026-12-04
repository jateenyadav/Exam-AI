import { normalizeDifficulty, normalizeType } from "@/lib/exam";
import type { SectionPattern } from "@/lib/syllabus";
import { plainMath } from "./plain-math";

/** One question as the AI (or the local bank) writes it. */
export type GeneratedQuestion = {
  questionText: string;
  options?: string[] | null;
  correctAnswer: string;
  solution: string;
  difficulty: "easy" | "medium" | "hard";
  chapterName: string;
  hasSubParts?: boolean;
  subParts?: { questionText: string; correctAnswer: string; marks: number }[];
};

/** A paper question ready to store (server) or keep on the device. Plain data, no Prisma. */
export type ShapedQuestion = {
  questionNumber: number;
  section: string;
  type: ReturnType<typeof normalizeType>;
  questionText: string;
  options?: string[];
  correctAnswer: string;
  solution: string;
  marks: number;
  negativeMarks: number;
  chapterName: string;
  difficulty: ReturnType<typeof normalizeDifficulty>;
  hasSubParts: boolean;
  subParts?: { questionText: string; correctAnswer: string; marks: number }[];
};

/**
 * Turn raw questions into exactly `section.questionCount` numbered paper questions.
 * Short AI output is topped up from `fallback` (the local bank). Pure, so the browser uses it too.
 */
export function shapeSection(
  parsed: GeneratedQuestion[],
  section: SectionPattern,
  chapters: string[],
  startNumber: number,
  fromBank: boolean,
  fallback: GeneratedQuestion[] = [],
): ShapedQuestion[] {
  const list = [...parsed];
  while (list.length < section.questionCount && fallback.length > 0) {
    list.push(fallback[list.length % fallback.length]);
  }
  return list.slice(0, section.questionCount).map((q, idx) => ({
    questionNumber: startNumber + idx,
    section: section.code,
    type: normalizeType(section.type),
    questionText: plainMath(q.questionText) || "Question text not available",
    options: q.options?.length ? q.options.map(plainMath) : undefined,
    correctAnswer: plainMath(q.correctAnswer) || "Answer not available",
    solution: plainMath(q.solution) || "Solution not available",
    marks: section.marksPerQuestion,
    negativeMarks: section.negativeMarks,
    // AI output: trust its chapter only if it's one the student picked; bank questions carry their real chapter.
    chapterName: chapters.includes(q.chapterName ?? "") || fromBank ? q.chapterName || chapters[idx % chapters.length] : chapters[idx % chapters.length],
    difficulty: normalizeDifficulty(q.difficulty),
    hasSubParts: Boolean(q.hasSubParts && q.subParts?.length),
    subParts: q.subParts?.length
      ? q.subParts.map((p) => ({ ...p, questionText: plainMath(p.questionText), correctAnswer: plainMath(p.correctAnswer) }))
      : undefined,
  }));
}

/** The sections of a pattern with their first question numbers. */
export function planSections(pattern: { sections: SectionPattern[] }) {
  let next = 1;
  return pattern.sections.map((section) => {
    const startNumber = next;
    next += section.questionCount;
    return { section, startNumber };
  });
}
