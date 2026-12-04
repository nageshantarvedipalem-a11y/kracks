"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

export function CountdownTimer({ endsAt }: { endsAt: string }) {
  const reduce = useReducedMotion();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (now === null) {
    return <p className="text-sm font-semibold text-white/80">Loading the clock…</p>;
  }

  const remaining = new Date(endsAt).getTime() - now;
  if (remaining <= 0) {
    return <p className="text-sm font-bold text-white">This flash sale has ended.</p>;
  }

  const total = Math.floor(remaining / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const parts = [
    { value: days, label: "d" },
    { value: hours, label: "h" },
    { value: minutes, label: "m" },
    { value: seconds, label: "s" },
  ];

  return (
    <div className="flex items-center gap-1.5" aria-live="polite">
      <span className="mr-1 text-sm font-semibold text-white">Ends in</span>
      {parts.map((part, index) => (
        <span key={part.label} className="flex items-center gap-1.5">
          <span className="grid h-10 min-w-10 place-items-center rounded-lg bg-white px-1.5 text-[#e11d48] shadow-sm">
            <motion.span
              key={part.value}
              initial={reduce ? false : { y: -6, opacity: 0.4 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.2 }}
              className="text-lg font-black tabular-nums"
            >
              {String(part.value).padStart(2, "0")}
            </motion.span>
            <span className="-mt-1 text-[10px] font-bold uppercase">{part.label}</span>
          </span>
          {index < parts.length - 1 ? <span className="font-black text-white">:</span> : null}
        </span>
      ))}
    </div>
  );
}
