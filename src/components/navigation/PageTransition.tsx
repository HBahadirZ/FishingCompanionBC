"use client";

import { motion } from "framer-motion";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { tabTransition } from "@/lib/motion";
import type { ReactNode } from "react";

export function PageTransition({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();

  if (reduced) {
    return <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>{children}</motion.div>;
  }

  return (
    <motion.div
      initial={tabTransition.initial}
      animate={tabTransition.animate}
      exit={tabTransition.exit}
      transition={tabTransition.transition}
      className="flex-1"
    >
      {children}
    </motion.div>
  );
}
