import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, parseBody, route } from "@/lib/http";
import { guestLimit } from "@/lib/mem-limit";
import { generateSectionQuestions, sectionPlan } from "@/lib/paper-generator";
import { planSections } from "@/lib/paper-generator/shape";
import { quickPattern } from "@/lib/quick";
import { getChaptersForSubject, getSubjectsForMode, type ExamMode } from "@/lib/syllabus";
import { EXAM_MODES } from "@/lib/validation";

export const maxDuration = 60;

const schema = z.object({
  mode: z.enum(EXAM_MODES),
  subject: z.string().min(1).max(40),
  chapters: z.array(z.string().min(1).max(120)).min(1).max(60),
  index: z.number().int().min(0).max(20),
  quick: z.boolean().default(false),
});

/**
 * POST /api/guest/section — build one section of a paper without touching the database.
 * The paper is kept on the student's device. AI writes the questions when a key is set;
 * otherwise (or if the AI fails) they come from the built-in question bank.
 */
export const POST = route(async (req) => {
  const { mode, subject, chapters, index, quick } = await parseBody(req, schema);
  if (!getSubjectsForMode(mode).includes(subject)) throw new HttpError(400, "Unknown subject for this exam");
  const known = new Set(getChaptersForSubject(mode, subject).map((c: { name: string }) => c.name));
  const picked = Array.from(new Set(chapters));
  if (!picked.every((c) => known.has(c))) throw new HttpError(400, "One or more chapters are not in the syllabus");

  guestLimit(req, "guest-section", 40, 15 * 60_000, "You've built a lot of papers in a short time. Take a break and try again in 15 minutes.");

  const sections = quick ? planSections(quickPattern(mode)) : sectionPlan(mode as ExamMode, subject).sections;
  const plan = sections[index];
  if (!plan) throw new HttpError(400, "No such section");
  const questions = await generateSectionQuestions(mode as ExamMode, subject, picked, plan.section, plan.startNumber, 45_000);
  return NextResponse.json({ index, questions });
});
