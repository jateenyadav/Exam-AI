import { describe, expect, it } from "vitest";
import { attempted, gradeObjective, tally } from "@/lib/device/grade";
import type { DeviceGrade, DeviceQuestion } from "@/lib/device/store";
import { shapeSection, planSections } from "@/lib/paper-generator/shape";
import { getLocalQuestions } from "@/lib/paper-generator/question-bank";
import { quickPattern, formatDuration } from "@/lib/quick";
import { getExamPattern } from "@/lib/syllabus";
import { memHit } from "@/lib/mem-limit";
import { fallbackReport } from "@/lib/evaluator/objective";

const q = (over: Partial<DeviceQuestion>): DeviceQuestion => ({
  id: "dev_q1",
  questionNumber: 1,
  section: "section_a",
  type: "mcq",
  questionText: "Q",
  options: ["A) 1", "B) 2", "C) 3", "D) 4"],
  correctAnswer: "B",
  solution: "",
  marks: 4,
  negativeMarks: 1,
  chapterName: "Kinematics",
  difficulty: "easy",
  hasSubParts: false,
  ...over,
});

describe("device marking", () => {
  it("marks MCQs with JEE negative marking", () => {
    expect(gradeObjective(q({}), "B")?.marksAwarded).toBe(4);
    expect(gradeObjective(q({}), "C")?.marksAwarded).toBe(-1);
    expect(gradeObjective(q({}), "")?.marksAwarded).toBe(0);
  });
  it("marks integer and multi-correct answers", () => {
    expect(gradeObjective(q({ type: "integer", correctAnswer: "4", negativeMarks: 0 }), "4")?.isCorrect).toBe(true);
    expect(gradeObjective(q({ type: "multiple_correct", correctAnswer: "A, C" }), ["C", "A"])?.marksAwarded).toBe(4);
    expect(gradeObjective(q({ type: "multiple_correct", correctAnswer: "A, C" }), ["A"])?.marksAwarded).toBe(2);
  });
  it("leaves written answers to the AI", () => {
    expect(gradeObjective(q({ type: "short_answer" }), "some working")).toBeNull();
  });
  it("knows what counts as attempted", () => {
    expect(attempted(undefined, false)).toBe(false);
    expect(attempted("  ", false)).toBe(false);
    expect(attempted([], false)).toBe(false);
    expect(attempted(undefined, true)).toBe(true);
    expect(attempted(["A"], false)).toBe(true);
  });
  it("adds up totals like the server: negatives count, the total never goes below zero", () => {
    const qs = [q({ id: "a" }), q({ id: "b", chapterName: "Gravitation", section: "section_b" })];
    const g = (marks: number, ok: boolean): DeviceGrade => ({ questionId: "x", answerText: "B", hasImage: false, isCorrect: ok, marksAwarded: marks, aiFeedback: "", modelAnswer: "" });
    const t = tally(qs, [g(4, true), g(-1, false)], 8);
    expect(t.marksObtained).toBe(3);
    expect(t.percentage).toBeCloseTo(37.5);
    expect(t.chapterBreakdown.Gravitation).toEqual({ total: 4, obtained: 0, questions: 1 });
    expect(t.weakChapters).toEqual(["Gravitation"]);
    expect(tally(qs, [g(-1, false), g(-1, false)], 8).marksObtained).toBe(0);
  });
});

describe("papers without the server", () => {
  it("builds every section of a real pattern from the local bank, numbered in order", () => {
    const pattern = getExamPattern("jee_mains", "physics");
    const plan = planSections(pattern);
    const chapters = ["Kinematics", "Laws of Motion"];
    const all = plan.flatMap(({ section, startNumber }) => shapeSection(getLocalQuestions("jee_mains", "physics", chapters, section), section, chapters, startNumber, true));
    expect(all.length).toBe(pattern.sections.reduce((n, s) => n + s.questionCount, 0));
    expect(all.map((x) => x.questionNumber)).toEqual(all.map((_, i) => i + 1));
    expect(all.every((x) => x.correctAnswer && x.questionText)).toBe(true);
  });
  it("tops up short AI output from the bank", () => {
    const section = quickPattern("class11").sections[0];
    const shaped = shapeSection([{ questionText: "only one", correctAnswer: "A", solution: "", difficulty: "easy", chapterName: "Gravitation" }], section, ["Gravitation"], 1, false, getLocalQuestions("class11", "physics", ["Gravitation"], section));
    expect(shaped).toHaveLength(10);
    expect(shaped[0].questionText).toBe("only one");
  });
  it("Quick 10 uses the exam's own marking", () => {
    expect(quickPattern("jee_mains")).toMatchObject({ totalMarks: 40, duration: 600 });
    expect(quickPattern("jee_mains").sections[0]).toMatchObject({ questionCount: 10, marksPerQuestion: 4, negativeMarks: 1 });
    expect(quickPattern("class12").sections[0]).toMatchObject({ marksPerQuestion: 1, negativeMarks: 0 });
    expect(formatDuration(600)).toBe("10 minutes");
    expect(formatDuration(10800)).toBe("3 hours");
    expect(formatDuration(5400)).toBe("1 hour 30 minutes");
  });
});

describe("guest limits and fallback report", () => {
  it("allows up to the limit in a window, then blocks, then resets", () => {
    const key = `t-${Math.random()}`;
    expect(memHit(key, 2, 1000, 0).ok).toBe(true);
    expect(memHit(key, 2, 1000, 10).ok).toBe(true);
    expect(memHit(key, 2, 1000, 20).ok).toBe(false);
    expect(memHit(key, 2, 1000, 1001).ok).toBe(true);
  });
  it("writes a plain report when the AI can't", () => {
    const r = fallbackReport(42, ["Gravitation"]);
    expect(r.weaknesses[0]).toContain("Gravitation");
    expect(r.recommendations[0]).toContain("Gravitation");
    expect(r.estimatedGrade).toBe("C2");
  });
});
