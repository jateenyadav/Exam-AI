"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

const NAMES: Record<string, string> = { "/dashboard": "Your progress", "/setup": "Choose a paper", "/review": "Flashcards", "/": "ExamAce" };

/**
 * Page transition: a curtain closes over the old page, the route changes underneath, then it lifts off the new
 * one. Fired by <TransitionLink> through a window event; under reduced motion links just navigate.
 */
export function RouteCurtain() {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<"idle" | "cover" | "reveal">("idle");
  const [label, setLabel] = useState("");
  const target = useRef<string | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const onGo = (e: Event) => {
      const href = (e as CustomEvent<string>).detail;
      const path = href.split(/[?#]/)[0] || "/";
      if (path === window.location.pathname) {
        router.push(href);
        return;
      }
      target.current = path;
      setLabel(NAMES[path] ?? "");
      setState("cover");
      router.prefetch(href);
      timers.current.push(window.setTimeout(() => router.push(href), 620));
      // If the route never changes (offline, error), lift the curtain anyway.
      timers.current.push(window.setTimeout(() => setState((s) => (s === "cover" ? "reveal" : s)), 5000));
    };
    window.addEventListener("ea:go", onGo);
    const pending = timers.current;
    return () => {
      window.removeEventListener("ea:go", onGo);
      pending.forEach(clearTimeout);
    };
  }, [router]);

  useEffect(() => {
    if (state !== "cover" || pathname !== target.current) return;
    window.scrollTo(0, 0);
    const t = window.setTimeout(() => setState("reveal"), 140);
    return () => clearTimeout(t);
  }, [pathname, state]);

  useEffect(() => {
    if (state !== "reveal") return;
    const t = window.setTimeout(() => setState("idle"), 800);
    return () => clearTimeout(t);
  }, [state]);

  return (
    <div aria-hidden className="route-curtain" data-state={state}>
      <div className="route-curtain-inner">
        <span className="route-bubble" />
        <span className="font-display text-3xl font-medium tracking-[-0.04em] sm:text-5xl">{label}</span>
      </div>
    </div>
  );
}
