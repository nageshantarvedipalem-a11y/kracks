"use client";

import { Archive, Bath, ChefHat, Droplets, House, LayoutGrid, Salad, Soup, SprayCan, Tag } from "lucide-react";
import type { DealLane } from "@/lib/deals";

const icons = {
  all: Tag,
  "kitchen-organizers": LayoutGrid,
  "cooking-tools": ChefHat,
  "storage-solutions": Archive,
  "cleaning-essentials": SprayCan,
  "food-choppers": Salad,
  "spice-racks": Soup,
  "oil-dispensers": Droplets,
  "sink-accessories": Bath,
  "home-essentials": House,
} as const;

export function DealCategories({
  lanes,
  selected,
  onSelect,
}: {
  lanes: Array<{ id: DealLane; label: string }>;
  selected: DealLane;
  onSelect: (lane: DealLane) => void;
}) {
  return (
    <section id="deal-categories">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-[#0b1a45]">
          <span className="text-[#F5B400]">⚡</span> Filter Deals by Category
        </h2>
        <button type="button" onClick={() => onSelect("all")} className="shrink-0 text-sm font-semibold text-[#666]">
          Clear filter →
        </button>
      </div>
      <div className="flex gap-4 overflow-x-auto pb-2">
        {lanes.map((lane) => {
          const Icon = icons[lane.id];
          const active = selected === lane.id;
          return (
            <button
              key={lane.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(lane.id)}
              className="flex w-[92px] shrink-0 flex-col items-center gap-2 text-center"
            >
              <span
                className={`grid h-16 w-16 place-items-center overflow-hidden rounded-2xl border-2 transition ${
                  active ? "border-[#ffc928] bg-[#fff6cc] shadow-md" : "border-transparent bg-[#f4f5f7] hover:-translate-y-0.5 hover:shadow"
                }`}
              >
                <Icon size={26} />
              </span>
              <span className={`text-[11px] font-semibold leading-tight ${active ? "text-[#0b1a45]" : "text-[#444]"}`}>{lane.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
