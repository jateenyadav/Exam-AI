import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, route } from "@/lib/http";
import { guestLimit } from "@/lib/mem-limit";
import { generateDetailedReport } from "@/lib/evaluator";

export const maxDuration = 60;

const breakdown = z.record(z.string().max(160), z.object({ total: z.number(), obtained: z.number(), questions: z.number().optional() }));
const schema = z.object({
  mode: z.string().max(40),
  subject: z.string().max(60),
  totalMarks: z.number().nonnegative().max(1000),
  marksObtained: z.number().max(1000),
  sectionBreakdown: breakdown,
  chapterBreakdown: breakdown,
  weakChapters: z.array(z.string().max(160)).max(60),
});

/** POST /api/guest/report — strengths, weak spots and next steps for a paper marked on the device. */
export const POST = route(async (req) => {
  const body = await parseBody(req, schema);
  guestLimit(req, "guest-report", 30, 15 * 60_000);
  return NextResponse.json({ report: await generateDetailedReport(body) });
});
