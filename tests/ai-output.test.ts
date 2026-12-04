import { describe, expect, it } from "vitest";
import { generatedQuestionsSchema, reportSchema, writtenEvaluationSchema } from "@/lib/validation";

describe("AI output with null fields", () => {
  it("accepts null options and sub-parts on written questions", () => {
    const r = generatedQuestionsSchema.safeParse([
      { questionText: "Find the current.", options: null, correctAnswer: 1.5, solution: null, difficulty: "easy", chapterName: "Current Electricity", hasSubParts: null, subParts: null },
    ]);
    expect(r.success).toBe(true);
    expect(r.data?.[0]).toMatchObject({ options: undefined, correctAnswer: "1.5", solution: "" });
  });
  it("accepts null feedback when marking and null lists in reports", () => {
    expect(writtenEvaluationSchema.parse({ marksAwarded: "2", isCorrect: null, feedback: null, modelAnswer: null })).toEqual({ marksAwarded: 2, feedback: "", modelAnswer: "" });
    expect(reportSchema.parse({ strengths: null, weaknesses: ["Optics"], recommendations: null, estimatedGrade: null }).weaknesses).toEqual(["Optics"]);
  });
});

import { extractJson, repairJsonEscapes } from "@/lib/ai";
import { plainMath } from "@/lib/paper-generator/plain-math";

describe("JSON with LaTeX backslashes left single", () => {
  it("parses invalid escapes like \\Omega and \\(", () => {
    const raw = String.raw`[{"questionText":"A 2 \(\Omega\) resistor","correctAnswer":"B"}]`;
    const out = extractJson(raw) as { questionText: string }[];
    expect(plainMath(out[0].questionText)).toBe("A 2 Ω resistor");
  });
  it("does not turn \\times or \\frac into a tab or form feed", () => {
    const out = extractJson(String.raw`{"a":"3 \times 4 and \frac{1}{2}"}`) as { a: string };
    expect(plainMath(out.a)).toBe("3 × 4 and 1/2");
  });
  it("keeps real escapes: newlines, quotes, unicode and doubled backslashes", () => {
    const raw = String.raw`{"a":"line1\nline2 \"q\" ° \\theta"}`;
    expect(repairJsonEscapes(raw)).toBe(raw);
    expect(extractJson(raw)).toEqual({ a: 'line1\nline2 "q" ° \\theta' });
  });
  it("still pulls JSON out of fences and prose", () => {
    expect(extractJson('Here you go:\n```json\n[{"x":1}]\n```')).toEqual([{ x: 1 }]);
  });
});
