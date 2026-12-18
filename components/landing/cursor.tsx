"use client";

import { useEffect, useRef } from "react";

/**
 * A thin ring that trails the pointer and opens up over links and buttons, with a label when an element asks
 * for one (data-cursor="Scroll"). The system cursor stays. Fine pointer only, never on touch or reduced motion.
 */
export function CursorRing() {
  const ref = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ok = window.matchMedia("(hover: hover) and (pointer: fine)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!ok) return;
    el.style.display = "flex";
    const pos = { x: -100, y: -100, tx: -100, ty: -100 };
    let raf = 0;
    const loop = () => {
      pos.x += (pos.tx - pos.x) * 0.2;
      pos.y += (pos.ty - pos.y) * 0.2;
      el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pos.tx = e.clientX;
      pos.ty = e.clientY;
      if (pos.x < -50) {
        pos.x = pos.tx;
        pos.y = pos.ty;
      }
      const t = e.target as HTMLElement | null;
      const named = t?.closest<HTMLElement>("[data-cursor]");
      const text = named?.dataset.cursor ?? "";
      if (label.current && label.current.textContent !== text) label.current.textContent = text;
      el.dataset.hover = String(!!t?.closest("a, button, [role='button']") || !!text);
      el.dataset.label = String(!!text);
      el.dataset.hidden = "false";
    };
    const onLeave = () => (el.dataset.hidden = "true");
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);
  return (
    <div ref={ref} aria-hidden className="cursor-ring" data-hidden="true" style={{ display: "none" }}>
      <span ref={label} className="cursor-label" />
    </div>
  );
}
