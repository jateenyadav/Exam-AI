import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, route } from "@/lib/http";
import { guestLimit } from "@/lib/mem-limit";
import { streamChat } from "@/lib/ai/stream";
import { TUTOR_SYSTEM, tutorContext } from "@/lib/tutor";

export const maxDuration = 60;

const schema = z.object({
  question: z.object({
    questionText: z.string().min(1).max(8000),
    options: z.array(z.string().max(1000)).max(8).nullable().optional(),
    correctAnswer: z.string().max(8000),
    solution: z.string().max(12000),
    marks: z.number().max(20),
    type: z.string().max(40),
    chapterName: z.string().max(160),
  }),
  answer: z.object({
    answerText: z.string().max(4000).nullable().optional(),
    hasImage: z.boolean().default(false),
    marksAwarded: z.number().nullable().optional(),
    aiFeedback: z.string().max(4000).nullable().optional(),
  }),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) })).max(10).default([]),
  message: z.string().trim().max(1000).optional(),
});

/** POST /api/guest/explain — the "Explain my mistake" tutor for a paper kept on the device. */
export const POST = route(async (req) => {
  const { question, answer, history, message } = await parseBody(req, schema);
  guestLimit(req, "guest-explain", 40, 60 * 60_000, "You've used a lot of explanations this hour. Try again a bit later.");
  const messages = [
    { role: "user" as const, content: `${tutorContext(question, answer)}\n\nExplain my mistake.` },
    ...history.slice(-8),
    ...(message ? [{ role: "user" as const, content: message }] : []),
  ];
  const fallback = `The AI tutor isn't available right now, so here is the reference solution:\n\n${question.solution || question.correctAnswer}\n\nCorrect answer: ${question.correctAnswer}`;
  const stream = streamChat({ system: TUTOR_SYSTEM, messages, label: "explain-guest" }, fallback);
  return new NextResponse(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
});
