import { describe, expect, it } from "vitest";
import { badgesFor, levelFor, nextGoal, progressionFor, streakFor, xpForExam, xpToReach } from "@/lib/progress";

const at = (d: string) => new Date(`${d}T10:00:00`);
const exam = (id: string, subject: string, day: string, percentage: number) => ({ id, subject, mode: "jee_mains", createdAt: at(day), percentage });

describe("xp and levels", () => {
  it("gives 50 XP for showing up and up to 150 for the score", () => {
    expect(xpForExam(0)).toBe(50);
    expect(xpForExam(100)).toBe(200);
    expect(xpForExam(72)).toBe(158);
    expect(xpForExam(-5)).toBe(50);
    expect(xpForExam(NaN)).toBe(50);
  });

  it("makes each level cost 50 XP more than the one before", () => {
    expect(xpToReach(1)).toBe(0);
    expect(xpToReach(2)).toBe(100);
    expect(xpToReach(3)).toBe(250);
    expect(xpToReach(4)).toBe(450);
  });

  it("places XP inside the right level", () => {
    expect(levelFor(0)).toMatchObject({ level: 1, into: 0, span: 100, toNext: 100, rank: "Fresher" });
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100)).toMatchObject({ level: 2, into: 0, span: 150 });
    expect(levelFor(460)).toMatchObject({ level: 4, into: 10, rank: "Locked in" });
  });
});

describe("streaks", () => {
  it("counts days in a row ending today", () => {
    const s = streakFor([exam("a", "physics", "2026-12-02", 50), exam("b", "physics", "2026-12-03", 50), exam("c", "physics", "2026-12-04", 50)], at("2026-12-04"));
    expect(s).toEqual({ current: 3, best: 3, doneToday: true });
  });

  it("keeps a streak alive until the end of today", () => {
    const s = streakFor([exam("a", "physics", "2026-12-02", 50), exam("b", "physics", "2026-12-03", 50)], at("2026-12-04"));
    expect(s).toEqual({ current: 2, best: 2, doneToday: false });
  });

  it("breaks after a missed day but remembers the best run", () => {
    const s = streakFor(
      [exam("a", "physics", "2026-11-20", 50), exam("b", "physics", "2026-11-21", 50), exam("c", "physics", "2026-11-22", 50), exam("d", "physics", "2026-12-01", 50)],
      at("2026-12-04"),
    );
    expect(s).toEqual({ current: 0, best: 3, doneToday: false });
  });

  it("counts two exams on one day once", () => {
    expect(streakFor([exam("a", "physics", "2026-12-04", 50), exam("b", "maths", "2026-12-04", 50)], at("2026-12-04")).current).toBe(1);
  });

  it("is empty with no exams", () => {
    expect(streakFor([], at("2026-12-04"))).toEqual({ current: 0, best: 0, doneToday: false });
  });
});

describe("badges", () => {
  it("earns first paper, 80+ club, all-rounder and comeback from real results", () => {
    const list = [
      exam("a", "Physics", "2026-12-01", 40),
      exam("b", "Chemistry", "2026-12-02", 66),
      exam("c", "Mathematics", "2026-12-03", 81),
      exam("d", "Physics", "2026-12-04", 58),
    ];
    const earned = badgesFor(list, at("2026-12-04")).filter((b) => b.earned).map((b) => b.key);
    expect(earned).toEqual(["first", "eighty", "streak3", "allround", "comeback"]);
  });

  it("shows progress on locked badges and picks the closest as the next goal", () => {
    const badges = badgesFor([exam("a", "Physics", "2026-12-04", 70)], at("2026-12-04"));
    const five = badges.find((b) => b.key === "five")!;
    expect(five).toMatchObject({ earned: false, progress: "1 / 5" });
    expect(nextGoal(badges)?.key).toBe("eighty");
  });

  it("adds it all up", () => {
    const p = progressionFor([exam("a", "Physics", "2026-12-04", 100), exam("b", "Physics", "2026-12-04", 0)], at("2026-12-04"));
    expect(p.level.xp).toBe(250);
    expect(p.level.level).toBe(3);
    expect(p.streak.current).toBe(1);
  });
});
