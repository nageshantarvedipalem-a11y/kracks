"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";

export function Hero() {
  const { t } = useI18n();
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let revert: () => void = () => undefined;
    let cancelled = false;
    import("gsap").then(({ default: gsap }) => {
      if (cancelled) return;
      const ctx = gsap.context(() => {
        gsap.from("[data-hero-line]", { y: 18, opacity: 0, stagger: 0.08, duration: 0.7, ease: "power2.out" });
      });
      revert = () => ctx.revert();
    });
    return () => {
      cancelled = true;
      revert();
    };
  }, []);

  return (
    <section className="grid items-end gap-8 lg:grid-cols-[1.15fr_0.85fr]">
      <div>
        <p data-hero-line className="text-xs uppercase tracking-[0.28em] text-accent">
          Independent sellers
        </p>
        <h1 data-hero-line className="mt-4 max-w-xl font-display text-5xl leading-[0.95] sm:text-7xl">
          {t.hero}
        </h1>
        <p data-hero-line className="mt-5 max-w-md text-lg text-[var(--muted-foreground)]">
          {t.heroBody}
        </p>
        <Link data-hero-line href="/c/textiles" className="mt-8 inline-flex rounded-full bg-primary px-5 py-3 text-sm text-[var(--primary-foreground)]">
          {t.browse}
        </Link>
      </div>
      <div data-hero-line className="relative min-h-[320px] overflow-hidden rounded-[28px] bg-[#c4552a]">
        <img
          src="https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1400&q=80"
          alt="Folded handloom cloth"
          className="h-full min-h-[320px] w-full object-cover"
        />
      </div>
    </section>
  );
}
