"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

let entered = false;

export function PageTransition({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const [play] = useState(() => entered && !reduce);

  useEffect(() => {
    entered = true;
  }, []);

  return (
    <motion.div
      initial={play ? { opacity: 0, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
