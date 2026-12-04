"use client";

import { useRef } from "react";
import { ChevronRight } from "lucide-react";
export function TopBrandDeals({
  selected,
  offers,
  sellers,
  onSelect,
}: {
  selected: string;
  offers: Record<string, number>;
  sellers: Array<{ id: string; name: string }>;
  onSelect: (id: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-extrabold">Top Brand Deals</h2>
        <button
          type="button"
          aria-label="Scroll brands"
          onClick={() => scroller.current?.scrollBy({ left: 240, behavior: "smooth" })}
          className="grid h-9 w-9 place-items-center rounded-full border border-[#eee] bg-white"
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <div ref={scroller} className="flex gap-3 overflow-x-auto pb-2">
        {sellers.map((seller) => (
          <BrandCard
            key={seller.id}
            name={seller.name}
            active={selected === seller.id}
            offer={offers[seller.id] ?? 0}
            onClick={() => onSelect(selected === seller.id ? "" : seller.id)}
          />
        ))}
      </div>
    </section>
  );
}

function BrandCard({ name, logo, offer, active, onClick }: { name: string; logo?: string; offer: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`w-[140px] shrink-0 rounded-2xl border bg-white px-3 py-4 text-center shadow-sm transition hover:-translate-y-0.5 ${
        active ? "border-[#FFC107] bg-[#fff8e1]" : "border-[#f0f0f0]"
      }`}
    >
      <span className="mx-auto grid h-10 w-full place-items-center">
        {logo ? <img src={logo} alt="" className="h-8 max-w-[72px] object-contain" /> : <span className="text-lg font-black">{name.split(/[^A-Za-z]+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join("")}</span>}
      </span>
      <span className="mt-2 block truncate text-sm font-bold tracking-tight text-[#1a1a1a]">{name}</span>
      <span className="mt-2 block text-xs font-semibold text-[#666]">{offer > 0 ? `Up to ${offer}% OFF` : "No listed deals"}</span>
    </button>
  );
}
