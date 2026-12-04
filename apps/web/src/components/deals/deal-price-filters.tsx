"use client";

export function DealPriceFilters({
  filters,
  selected,
  onSelect,
}: {
  filters: ReadonlyArray<{ id: string; label: string }>;
  selected: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {filters.map((filter) => {
        const active = selected === filter.id;
        return (
          <button
            key={filter.id}
            type="button"
            onClick={() => onSelect(filter.id)}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              active ? "bg-[#FFC107] text-[#1a1a1a]" : "bg-white text-[#333] ring-1 ring-[#ececec] hover:bg-[#fff8e1]"
            }`}
          >
            {filter.label}
          </button>
        );
      })}
    </div>
  );
}
