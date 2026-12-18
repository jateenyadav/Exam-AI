"use client";

import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

type VTDocument = Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };

/**
 * Light / dark switch (dark is the default). next-themes saves the choice. Where the browser supports View Transitions,
 * the new theme spreads out in a circle from the button; otherwise (or under reduced motion) it just swaps.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = dark ? "light" : "dark";
    const doc = document as VTDocument;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!doc.startViewTransition || reduce) {
      setTheme(next);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const root = document.documentElement;
    const vt = doc.startViewTransition(() => {
      // Swap the class here so the new snapshot already has the new theme, then let next-themes catch up.
      root.classList.toggle("dark", next === "dark");
      root.style.colorScheme = next;
      flushSync(() => setTheme(next));
    });
    vt.ready
      .then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 650, easing: "cubic-bezier(.2,.7,.2,1)", pseudoElement: "::view-transition-new(root)" },
        );
      })
      .catch(() => {});
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Light theme" : "Dark theme"}
      className="group relative inline-flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-foreground/80 transition-[background-color,color,transform] duration-150 hover:bg-muted hover:text-foreground active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      {/* Both icons rendered until mounted would flash; show a neutral one first. */}
      {dark ? (
        <Sun className="h-[18px] w-[18px] transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] group-hover:rotate-90" strokeWidth={1.8} aria-hidden />
      ) : (
        <Moon className="h-[18px] w-[18px] transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] group-hover:-rotate-12" strokeWidth={1.8} aria-hidden />
      )}
    </button>
  );
}
