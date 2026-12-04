"use client";

import { useEffect, useState } from "react";

export function Countdown() {
  const [left, setLeft] = useState(2 * 3600 + 14 * 60 + 36);

  useEffect(() => {
    const timer = window.setInterval(() => setLeft((value) => (value > 0 ? value - 1 : 0)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const hours = String(Math.floor(left / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((left % 3600) / 60)).padStart(2, "0");
  const seconds = String(left % 60).padStart(2, "0");

  return (
    <span className="rounded-full bg-[#fff1f0] px-2.5 py-1 text-xs font-bold text-[#e23b3b]">
      Ends in {hours} : {minutes} : {seconds}
    </span>
  );
}
