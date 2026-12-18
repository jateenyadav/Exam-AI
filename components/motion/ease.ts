/** Shared motion tokens: one ease and a few durations, so every reveal feels like the same hand. */
export const EASE_OUT = [0.2, 0.7, 0.2, 1] as const;
export const DUR = { fast: 0.35, base: 0.7, slow: 0.9 } as const;

/** True on touch-first devices, where cursor effects (tilt, spotlight, magnetic) are switched off. */
export function coarsePointer() {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}
