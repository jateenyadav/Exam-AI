/**
 * One view of the student's history across the server (when its database works) and this device.
 */
import type { FinishedExam } from "@/lib/progress";
import { device, type DeviceSession } from "./store";

export type HistorySession = {
  id: string;
  mode: string;
  subject: string;
  totalMarks: number;
  status: string;
  createdAt: string;
  quick?: boolean;
  onDevice: boolean;
  result: { marksObtained: number; percentage: number; chapterBreakdown?: unknown } | null;
};

export type ServerStudent = { id: string; name: string; email: string; sessions: Omit<HistorySession, "onDevice">[] };

export function deviceHistory(): HistorySession[] {
  return device.sessions().map((s: DeviceSession) => ({
    id: s.id,
    mode: s.mode,
    subject: s.subject,
    totalMarks: s.totalMarks,
    status: s.status === "completed" ? "completed" : s.status,
    createdAt: s.createdAt,
    quick: s.quick,
    onDevice: true,
    result: s.result ? { marksObtained: s.result.marksObtained, percentage: s.result.percentage, chapterBreakdown: s.result.chapterBreakdown } : null,
  }));
}

/** Server student (or null if signed out / the database is down) plus device history, newest first. */
export async function loadHistory(): Promise<{ student: ServerStudent | null; serverDown: boolean; sessions: HistorySession[] }> {
  let student: ServerStudent | null = null;
  let serverDown = false;
  try {
    const res = await fetch("/api/session");
    if (res.ok) student = (await res.json()).student;
    else if (res.status >= 500) serverDown = true;
  } catch {
    serverDown = true;
  }
  const sessions = [...(student?.sessions ?? []).map((s) => ({ ...s, onDevice: false })), ...deviceHistory()].sort(
    (a, b) => +new Date(b.createdAt) - +new Date(a.createdAt),
  );
  return { student, serverDown, sessions };
}

export function finishedExams(sessions: HistorySession[]): FinishedExam[] {
  return sessions
    .filter((s) => s.result)
    .map((s) => ({ id: s.id, subject: s.subject, mode: s.mode, createdAt: s.createdAt, percentage: s.result!.percentage }));
}
