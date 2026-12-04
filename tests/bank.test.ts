import { describe, expect, it } from "vitest";
import { getLocalQuestions } from "@/lib/paper-generator/question-bank";
import { ExamMode, getChaptersForSubject, getExamPattern, getSubjectsForMode } from "@/lib/syllabus";
import physics from "@/lib/paper-generator/bank/physics.json";
import chemistry from "@/lib/paper-generator/bank/chemistry.json";
import mathematics from "@/lib/paper-generator/bank/mathematics.json";
import english from "@/lib/paper-generator/bank/english.json";

type Item = { kind: string; questionText: string; options?: string[]; correctAnswer: string; chapterName: string; classLevel?: number; subParts?: unknown[] };
const BANKS: Record<string, Item[]> = { physics, chemistry, mathematics, english } as Record<string, Item[]>;

function bankPaper(mode: ExamMode, subject: string) {
  const chapters = getChaptersForSubject(mode, subject).map((c) => c.name);
  const used = new Set<string>();
  // The wording added to multiple-correct questions is removed, so a repeat across sections is still caught.
  return getExamPattern(mode, subject).sections.flatMap((s) => getLocalQuestions(mode, subject, chapters, s, used))
    .map((q) => ({ ...q, questionText: q.questionText.replace(" (one or more correct)", "") }));
}

describe("written question bank", () => {
  for (const [subject, items] of Object.entries(BANKS)) {
    it(`${subject}: well-formed items`, () => {
      const names = new Set([...getChaptersForSubject("class11", subject), ...getChaptersForSubject("class12", subject)].map((c) => c.name));
      expect(new Set(items.map((q) => q.questionText)).size).toBe(items.length);
      for (const q of items) {
        expect(names.has(q.chapterName), q.chapterName).toBe(true);
        if (q.kind === "mcq") {
          expect(q.options).toHaveLength(4);
          expect(q.correctAnswer).toMatch(/^[ABCD]$/);
        }
        if (q.kind === "integer") expect(q.correctAnswer).toMatch(/^\d{1,2}$/);
      }
    });
  }

  for (const mode of ["class11", "class12", "jee_mains", "jee_advanced"] as ExamMode[]) {
    for (const subject of getSubjectsForMode(mode).filter((s) => s !== "full_mock")) {
      it(`${mode} ${subject}: a bank-only paper has no repeats`, () => {
        const paper = bankPaper(mode, subject);
        const unique = new Set(paper.map((q) => q.questionText)).size;
        expect(unique).toBe(paper.length);
      });
    }
  }

  it("CBSE papers keep to their own class", () => {
    for (const mode of ["class11", "class12"] as const) {
      const level = mode === "class11" ? 11 : 12;
      for (const subject of getSubjectsForMode(mode).filter((s) => s !== "full_mock")) {
        const byText = new Map(BANKS[subject]?.map((q) => [q.questionText, q]));
        const own = new Set(getChaptersForSubject(mode, subject).map((c) => c.name));
        for (const q of bankPaper(mode, subject)) {
          const item = byText.get(q.questionText);
          if (!item) continue; // older built-in question
          expect(own.has(item.chapterName), `${mode} ${subject}: ${item.chapterName}`).toBe(true);
          if (item.classLevel) expect(item.classLevel).toBe(level);
        }
      }
    }
  });
});
