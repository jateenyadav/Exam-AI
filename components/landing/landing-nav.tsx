"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { LogoMark, Wordmark } from "@/components/brand/site-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { Magnetic } from "@/components/motion/magnetic";
import { TransitionLink } from "@/components/motion/transition-link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "#paper", label: "The paper" },
  { href: "#after", label: "After you submit" },
  { href: "#exams", label: "Exams" },
];

/** Floating nav: clear over the hero, a glass pill once you scroll, tucked away while scrolling down. */
export function LandingNav() {
  const [solid, setSolid] = useState(false);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setSolid(y > 40);
      setHidden(y > 600 && y > last + 2);
      if (y < last - 2) setHidden(false);
      last = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 px-3 pt-3 transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] sm:px-5",
        hidden && "-translate-y-[120%]",
      )}
    >
      <div
        data-enter
        style={{ ["--d" as string]: "900ms" }}
        className={cn(
          "mx-auto flex h-14 max-w-[1320px] items-center justify-between gap-2 rounded-full border pl-3 pr-1.5 transition-[background-color,border-color,box-shadow] duration-500 sm:pl-4",
          solid ? "border-border/80 bg-background/70 shadow-[0_10px_30px_-20px_hsl(var(--clay-drop)/0.7)] backdrop-blur-xl" : "border-transparent",
        )}
      >
        <a href="#top" aria-label="ExamAce, back to top" className="group flex min-h-10 shrink-0 items-center gap-2.5 rounded-full pr-1">
          <LogoMark />
          <Wordmark className="hidden min-[360px]:inline" />
        </a>
        <nav
          aria-label="Sections"
          data-ink-guard="2"
          className={cn(
            "hidden items-center gap-1 rounded-full border p-1 transition-[background-color,border-color] duration-500 lg:flex",
            solid ? "border-transparent" : "border-foreground/10 bg-background/45 backdrop-blur-md",
          )}
        >
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="ink-nav-link group relative rounded-full px-3.5 py-2 text-sm transition-colors">
              <span className="draw-line pb-0.5">{l.label}</span>
            </a>
          ))}
          <TransitionLink href="/dashboard" className="ink-nav-link group relative rounded-full px-3.5 py-2 text-sm transition-colors">
            <span className="draw-line pb-0.5">My progress</span>
          </TransitionLink>
        </nav>
        <div className="flex items-center gap-1">
          <Magnetic strength={0.3}>
            <TransitionLink href="/setup" className={cn(buttonVariants({ size: "sm" }), "h-10 rounded-full px-4")}>
              <span className="hidden min-[400px]:inline">Start a mock test</span>
              <span className="min-[400px]:hidden">Start a test</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden />
            </TransitionLink>
          </Magnetic>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
