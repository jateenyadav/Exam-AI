import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { HttpError, parseBody, route } from "@/lib/http";
import { DAY, enforce } from "@/lib/rate-limit";
import { canReveal } from "@/lib/exam";
import { objectId } from "@/lib/validation";
import { streamChat } from "@/lib/ai/stream";
import { TUTOR_SYSTEM, tutorContext } from "@/lib/tutor";

export const maxDuration = 60;

const schema = z.object({
  sessionId: objectId,
  questionId: objectId,
  // Follow-up chat: earlier turns of this explanation (kept short to bound cost).
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
    .max(10)
    .default([]),
  message: z.string().trim().max(1000).optional(),
});

/** POST /api/explain — "Explain my mistake": a streamed AI tutor for one graded question. */
export const POST = route(async (req) => {
  const student = await requireStudent(req);
  const { sessionId, questionId, history, message } = await parseBody(req, schema);

  const session = await prisma.examSession.findUnique({ where: { id: sessionId }, select: { studentId: true, status: true, mode: true, subject: true } });
  if (!session || session.studentId !== student.id) throw new HttpError(404, "Exam not found");
  // Never explain while the exam is running — that would leak the answer key.
  if (!canReveal(session)) throw new HttpError(409, "Explanations unlock after you submit the exam");

  const question = await prisma.question.findFirst({ where: { id: questionId, sessionId } });
  if (!question) throw new HttpError(404, "Question not found in this exam");
  const answer = await prisma.studentAnswer.findUnique({ where: { sessionId_questionId: { sessionId, questionId } } });

  await enforce(`explain:${student.id}`, 40, DAY, "You've used today's explanations (40). Come back tomorrow!");

  const context = tutorContext(question, answer);

  const messages = [
    { role: "user" as const, content: `${context}\n\nExplain my mistake.` },
    ...history.slice(-8),
    ...(message ? [{ role: "user" as const, content: message }] : []),
  ];

  const fallback = `The AI tutor is busy right now, so here is the reference solution:\n\n${question.solution || question.correctAnswer}\n\nCorrect answer: ${question.correctAnswer}`;
  const stream = streamChat({ system: TUTOR_SYSTEM, messages, label: "explain" }, fallback);
  return new NextResponse(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
});
