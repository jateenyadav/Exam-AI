/**
 * Device storage: papers, answers, results and flashcards kept in this browser (localStorage).
 * Used when the server database can't be reached, and for Quick 10 and offline practice.
 * Photos stay in IndexedDB (lib/photo-store) until the paper is marked.
 */
import type { ShapedQuestion } from "@/lib/paper-generator/shape";
import type { Breakdown } from "@/lib/evaluator/objective";
import { schedule, type Rating } from "@/lib/srs";

export type DeviceQuestion = ShapedQuestion & { id: string };

export type DeviceGrade = {
  questionId: string;
  answerText: string | null;
  hasImage: boolean;
  isCorrect: boolean;
  marksAwarded: number;
  aiFeedback: string;
  modelAnswer: string;
};

export type DeviceResult = {
  totalMarks: number;
  marksObtained: number;
  percentage: number;
  sectionBreakdown: Breakdown;
  chapterBreakdown: Breakdown;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  estimatedGrade: string;
};

export type DeviceSession = {
  id: string;
  mode: string;
  subject: string;
  chapters: string[];
  quick: boolean;
  totalMarks: number;
  duration: number;
  createdAt: string;
  startTime: string;
  status: "active" | "submitted" | "completed";
  autoSubmitted?: boolean;
  questions: DeviceQuestion[];
  answers: Record<string, string | string[]>;
  /** Questions with a photo answer (the photos themselves are in IndexedDB). */
  photoIds: string[];
  graded: DeviceGrade[];
  result: DeviceResult | null;
  /** Where the questions came from: the AI on the server, or the built-in bank. */
  source: "ai" | "bank" | "mixed";
};

export type DeviceCard = {
  id: string;
  questionId: string;
  sessionId: string;
  mode: string;
  subject: string;
  chapterName: string;
  type: string;
  questionText: string;
  options: string[] | null;
  correctAnswer: string;
  solution: string;
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  dueAt: string;
};

type Data = { v: 1; profile: { name: string; email: string } | null; sessions: DeviceSession[]; cards: DeviceCard[] };

const KEY = "examace-device-v1";
const MAX_SESSIONS = 80;
const MAX_CARDS = 600;

export const DEVICE_PREFIX = "dev_";
export const isDeviceId = (id: string | null | undefined) => Boolean(id && id.startsWith(DEVICE_PREFIX));

export function newId(kind = ""): string {
  const rnd = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().replace(/-/g, "") : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `${DEVICE_PREFIX}${kind}${rnd.slice(0, 20)}`;
}

function empty(): Data {
  return { v: 1, profile: null, sessions: [], cards: [] };
}

function read(): Data {
  if (typeof localStorage === "undefined") return empty();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const d = JSON.parse(raw) as Data;
    return d && d.v === 1 ? { ...empty(), ...d } : empty();
  } catch {
    return empty();
  }
}

function write(d: Data) {
  if (typeof localStorage === "undefined") return;
  const trimmed: Data = { ...d, sessions: d.sessions.slice(0, MAX_SESSIONS), cards: d.cards.slice(0, MAX_CARDS) };
  try {
    localStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch {
    // Storage full: drop the oldest half of the history and try once more.
    trimmed.sessions = trimmed.sessions.slice(0, Math.ceil(trimmed.sessions.length / 2));
    localStorage.setItem(KEY, JSON.stringify(trimmed));
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event("examace-device"));
}

export const device = {
  profile: () => read().profile,
  saveProfile(name: string, email: string) {
    const d = read();
    d.profile = { name: name.trim(), email: email.trim() };
    write(d);
  },

  sessions: () => read().sessions,
  session: (id: string) => read().sessions.find((s) => s.id === id) ?? null,
  saveSession(s: DeviceSession) {
    const d = read();
    d.sessions = [s, ...d.sessions.filter((x) => x.id !== s.id)].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    write(d);
  },
  updateSession(id: string, patch: Partial<DeviceSession>) {
    const d = read();
    const i = d.sessions.findIndex((s) => s.id === id);
    if (i < 0) return null;
    d.sessions[i] = { ...d.sessions[i], ...patch };
    write(d);
    return d.sessions[i];
  },

  cards: () => read().cards,
  dueCards(now = new Date()) {
    return read().cards.filter((c) => new Date(c.dueAt) <= now);
  },
  /** Wrong answers become flashcards (one per question; an existing card is kept). */
  addCards(cards: Omit<DeviceCard, "id" | "ease" | "intervalDays" | "reps" | "lapses" | "dueAt">[], now = new Date()) {
    const d = read();
    const have = new Set(d.cards.map((c) => c.questionId));
    const fresh = cards
      .filter((c) => !have.has(c.questionId))
      .map((c): DeviceCard => ({ ...c, id: newId("card_"), ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueAt: now.toISOString() }));
    d.cards = [...fresh, ...d.cards];
    write(d);
    return fresh.length;
  },
  rateCard(id: string, rating: Rating, now = new Date()) {
    const d = read();
    const c = d.cards.find((x) => x.id === id);
    if (!c) return;
    const next = schedule(c, rating, now);
    Object.assign(c, { ease: next.ease, intervalDays: next.intervalDays, reps: next.reps, lapses: next.lapses, dueAt: next.dueAt.toISOString() });
    write(d);
  },

  clear() {
    write(empty());
  },
};
