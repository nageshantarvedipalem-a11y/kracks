"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BadgePercent, Clock3, Flame } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

export function DealsHero({ maxOff, endsAt, onExplore }: { maxOff: number; endsAt: string; onExplore: () => void }) {
  const reduce = useReducedMotion();
  const [limited, setLimited] = useState(false);

  useEffect(() => {
    setLimited(new Date(endsAt).getTime() > Date.now());
  }, [endsAt]);

  const rise = (delay: number) =>
    reduce ? {} : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.4, delay, ease: "easeOut" as const } };
  const hover = reduce ? undefined : { scale: 1.02 };
  const tap = reduce ? undefined : { scale: 0.98 };
  const float = (delay: number, distance: number) =>
    reduce ? undefined : { y: [0, distance, 0] };
  const floatTransition = (delay: number) =>
    reduce ? undefined : { duration: 5.2, repeat: Infinity, ease: "easeInOut" as const, delay };

  return (
    <motion.section
      initial={reduce ? undefined : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="overflow-hidden rounded-[28px] bg-[linear-gradient(100deg,#0b1a45_0%,#2d4583_100%)]"
    >
      <div className="grid items-center gap-6 p-5 sm:p-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8 lg:p-10">
        <div>
          <motion.p {...rise(0.05)} className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#ffd23f] ring-1 ring-inset ring-white/25">
            <Flame size={14} /> KRACS MEGA DEALS FESTIVAL
          </motion.p>
          <motion.h1 {...rise(0.1)} className="mt-4 max-w-xl text-[2rem] font-black leading-[1.08] tracking-tight text-white sm:text-5xl">
            BIG DEALS. BIGGER <span className="box-decoration-clone bg-[#ffd23f] px-1 text-[#0b1a45]">SAVINGS!</span>
          </motion.h1>
          <motion.p {...rise(0.16)} className="mt-4 max-w-lg text-sm leading-6 text-white/85 sm:text-base">
            Discover amazing offers, exclusive discounts and unbeatable deals across your favourite categories on KRACS.
          </motion.p>
          <motion.div {...rise(0.22)} className="mt-6 flex flex-wrap gap-3">
            <motion.button type="button" onClick={onExplore} whileHover={hover} whileTap={tap} className="inline-flex min-h-11 items-center rounded-full bg-[#f5b400] px-5 py-3 text-sm font-bold text-[#0b1a45]">
              Explore Deals →
            </motion.button>
            <motion.div whileHover={hover} whileTap={tap}>
              <Link href="/trending" className="inline-flex min-h-11 items-center rounded-full border border-white/45 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-white/10">
                Trending Products →
              </Link>
            </motion.div>
          </motion.div>
        </div>

        <div className="relative mx-auto h-[250px] w-full max-w-md sm:h-[320px]">
          <div className="absolute inset-0 overflow-hidden">
            <motion.img
              // A local, full-resolution photo: the page no longer waits on an image from another site.
              src="/brand/hero-cooking-tools.jpg"
              width={1200}
              height={760}
              loading="eager"
              decoding="async"
              alt="Kitchen tools and cookware on a counter"
              className="h-full w-full rounded-[32px] object-cover shadow-[0_20px_50px_-20px_rgba(11,26,69,0.5)]"
              animate={float(0, -8)}
              transition={floatTransition(0)}
            />
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-1 hidden items-end justify-between gap-2 lg:flex">
            {maxOff > 0 ? (
              <motion.p
                animate={float(0.15, -5)}
                transition={floatTransition(0.15)}
                className="flex items-center gap-1.5 rounded-2xl bg-white px-3 py-2 text-[11px] font-bold text-[#0b1a45] shadow-[0_8px_20px_rgba(3,10,35,0.35)]"
              >
                <BadgePercent size={14} className="text-[#f5b400]" /> Up to {maxOff}% off
              </motion.p>
            ) : null}
            {limited ? (
              <motion.p
                animate={float(0.35, 5)}
                transition={floatTransition(0.35)}
                className="ml-auto flex items-center gap-1.5 rounded-2xl bg-white px-3 py-2 text-[11px] font-bold text-[#0b1a45] shadow-[0_8px_20px_rgba(3,10,35,0.35)]"
              >
                <Clock3 size={14} className="text-[#f5b400]" /> Limited Time Deals
              </motion.p>
            ) : null}
          </div>
        </div>

        {maxOff > 0 || limited ? (
          <div className={`grid gap-2 lg:hidden ${maxOff > 0 && limited ? "sm:grid-cols-2" : ""}`}>
            {maxOff > 0 ? (
              <p className="flex items-center justify-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-xs font-bold shadow-sm">
                <span className="text-[#0b1a45]">Up to {maxOff}% off</span>
              </p>
            ) : null}
            {limited ? (
              <p className="flex items-center justify-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-xs font-bold text-[#0b1a45] shadow-sm">
                <Clock3 size={15} className="text-[#f5b400]" /> Limited Time Deals
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </motion.section>
  );
}
