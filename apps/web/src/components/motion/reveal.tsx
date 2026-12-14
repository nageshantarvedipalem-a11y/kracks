"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Fades and lifts its content in when it scrolls into view.
 * With stagger, direct children come in one after another (order set in globals.css).
 * Shown at once when the visitor prefers reduced motion or the browser has no IntersectionObserver.
 */
export function Reveal({ children, className = "", stagger = false }: { children: React.ReactNode; className?: string; stagger?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"pending" | "in" | "static">("pending");

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      setState("static");
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setState("in");
        observer.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const motion = state === "pending" ? "kx-pending" : state === "in" ? "kx-in" : "";
  return (
    <div ref={ref} className={`${className} ${motion} ${stagger && state !== "static" ? "kx-stagger" : ""}`.replace(/\s+/g, " ").trim()}>
      {children}
    </div>
  );
}
