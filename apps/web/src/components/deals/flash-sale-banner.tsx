"use client";

import { Zap } from "lucide-react";
import { CountdownTimer } from "@/components/deals/countdown-timer";

export function FlashSaleBanner({ endsAt, onView }: { endsAt: string; onView: () => void }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-gradient-to-r from-[#ff2d55] to-[#ff5d7a] px-4 py-4 text-white shadow-md lg:flex-row lg:items-center lg:justify-between lg:px-6">
      <div className="flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15">
          <Zap size={26} className="fill-white" />
        </span>
        <div>
          <p className="text-lg font-black tracking-wide">FLASH SALE</p>
          <p className="text-xs font-medium text-white/90">Limited Stock • Biggest Discounts • Hurry!</p>
        </div>
      </div>
      <CountdownTimer endsAt={endsAt} />
      <button type="button" onClick={onView} className="shrink-0 rounded-full bg-[#FFC107] px-4 py-2.5 text-sm font-bold text-[#1a1a1a]">
        View All Flash Deals →
      </button>
    </section>
  );
}
