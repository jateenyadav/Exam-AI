"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

/** Light / dark switch. next-themes saves the choice; first visit follows the device setting. */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      className="group inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground transition-[transform,background-color] duration-300 hover:rotate-12 hover:bg-tone-lemon-soft active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      {/* Both icons rendered until mounted would flash; show a neutral one first. */}
      {dark ? <Sun className="h-[18px] w-[18px] text-tone-lemon" strokeWidth={2.4} aria-hidden /> : <Moon className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden />}
    </button>
  );
}
