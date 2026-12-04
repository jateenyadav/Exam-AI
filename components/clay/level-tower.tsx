"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import type { Tower } from "@/lib/clay/tower-engine";

function webglOk() {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * The 3D level tower. three.js loads only on the client, after the page is up.
 * Without WebGL a flat stack of clay steps shows instead. Tap the scene to make the buddy jump.
 */
export function LevelTower({ level, progress, className }: { level: number; progress: number; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const towerRef = useRef<Tower | null>(null);
  const { resolvedTheme } = useTheme();
  const [mode, setMode] = useState<"loading" | "3d" | "flat">("loading");
  const dark = resolvedTheme === "dark";
  const darkRef = useRef(dark);
  darkRef.current = dark;

  useEffect(() => {
    if (!webglOk()) {
      setMode("flat");
      return;
    }
    let cancelled = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("@/lib/clay/tower-engine")
      .then(({ createTower }) => {
        if (cancelled || !canvasRef.current) return;
        towerRef.current = createTower(canvasRef.current, { level, progress: progress / 100, dark: darkRef.current, reduced });
        setMode("3d");
      })
      .catch(() => setMode("flat"));
    return () => {
      cancelled = true;
      towerRef.current?.dispose();
      towerRef.current = null;
    };
  }, [level, progress]);

  useEffect(() => {
    towerRef.current?.setDark(dark);
  }, [dark]);

  return (
    <div className={cn("relative", className)}>
      <canvas
        ref={canvasRef}
        aria-hidden
        onClick={() => towerRef.current?.jump()}
        className={cn("absolute inset-0 h-full w-full cursor-pointer transition-opacity duration-700", mode === "3d" ? "opacity-100" : "opacity-0")}
      />
      {mode === "flat" && <FlatTower level={level} />}
      <span className="sr-only">Level tower: you are on level {level}.</span>
    </div>
  );
}

const STEP_COLORS = ["bg-tone-pink", "bg-tone-amber", "bg-tone-lemon", "bg-tone-sky", "bg-tone-green", "bg-tone-teal"];

function FlatTower({ level }: { level: number }) {
  const rows = [level + 2, level + 1, level, level - 1, level - 2].filter((n) => n >= 1);
  return (
    <div aria-hidden className="absolute inset-0 flex flex-col items-center justify-center gap-2">
      {rows.map((n, i) => (
        <div
          key={n}
          className={cn(
            "flex h-10 items-center justify-center rounded-2xl font-display text-sm font-extrabold shadow-soft",
            n <= level ? `${STEP_COLORS[(n - 1) % STEP_COLORS.length]} text-ink` : "bg-muted text-muted-foreground",
          )}
          style={{ width: `${46 + i * 9}%`, marginLeft: `${(i % 2 ? 1 : -1) * 8}%` }}
        >
          {n === level ? `You · Lv ${n}` : `Lv ${n}`}
        </div>
      ))}
    </div>
  );
}
