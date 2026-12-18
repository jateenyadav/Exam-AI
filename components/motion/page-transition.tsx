"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";

// The first page load is server-rendered and shown as is; only client-side navigations fade in.
let firstPaint = true;

/** Opacity-only on purpose: a transform here would break position: fixed inside the exam room. */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const [initial] = useState(() => (firstPaint ? false : { opacity: 0 }));
  useEffect(() => {
    firstPaint = false;
  }, []);
  return (
    <motion.div initial={initial} animate={{ opacity: 1 }} transition={{ duration: 0.32, ease: [0.2, 0.7, 0.2, 1] }}>
      {children}
    </motion.div>
  );
}
