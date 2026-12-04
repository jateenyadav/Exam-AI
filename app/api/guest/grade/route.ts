import { NextResponse } from "next/server";
import { z } from "zod";
import { HttpError, parseBody, route } from "@/lib/http";
import { guestLimit } from "@/lib/mem-limit";
import { evaluateWrittenAnswer } from "@/lib/evaluator";
import { MAX_ANSWER_CHARS, MAX_IMAGE_BYTES } from "@/lib/validation";

export const maxDuration = 60;

const schema = z.object({
  questionText: z.string().min(1).max(8000),
  correctAnswer: z.string().max(8000),
  solution: z.string().max(12000),
  marks: z.number().positive().max(20),
  questionType: z.string().max(40),
  answerText: z.string().max(MAX_ANSWER_CHARS).optional(),
  /** data:image/jpeg;base64,... */
  image: z.string().max(Math.ceil(MAX_IMAGE_BYTES * 1.4)).optional(),
});

/** POST /api/guest/grade — mark one written answer (typed and/or photo) for a paper kept on the device. */
export const POST = route(async (req) => {
  const body = await parseBody(req, schema);
  guestLimit(req, "guest-grade", 120, 15 * 60_000);
  let imageBase64: string | undefined;
  let mimeType: string | undefined;
  if (body.image) {
    const m = body.image.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) throw new HttpError(400, "Photo must be a JPEG, PNG or WebP image");
    mimeType = m[1];
    imageBase64 = m[2];
  }
  const result = await evaluateWrittenAnswer({ ...body, imageBase64, mimeType });
  return NextResponse.json({ result });
});
