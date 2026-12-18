"use client";

import { MotionConfig } from "framer-motion";

/** Every framer animation in the app follows the device's reduced-motion setting. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
