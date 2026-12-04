"use client";

import { BadgePercent, Gift, ShieldCheck, Truck } from "lucide-react";

const benefits = [
  { icon: Truck, title: "Fast Delivery", body: "Across India" },
  { icon: ShieldCheck, title: "Trusted Sellers", body: "Verified & Reliable" },
  { icon: BadgePercent, title: "Best Prices", body: "Deals Every Day" },
  { icon: Gift, title: "Rewards & Offers", body: "Earn More, Save More" },
];

export function MarketplaceBenefits() {
  return (
    <section className="grid gap-3 rounded-3xl bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
      {benefits.map((benefit) => (
        <div key={benefit.title} className="flex items-center gap-3 rounded-2xl px-2 py-2 transition hover:bg-[#fff8e1]">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#fff4cc] text-[#8a5a00]">
            <benefit.icon size={20} />
          </span>
          <span>
            <span className="block text-sm font-bold">{benefit.title}</span>
            <span className="block text-xs text-[#777]">{benefit.body}</span>
          </span>
        </div>
      ))}
    </section>
  );
}
