"use client";

import { motion, useReducedMotion } from "motion/react";
import { DealProductCard } from "@/components/deals/deal-product-card";
import type { CatalogCard } from "@/lib/deals";

export function DealsProductGrid({
  products,
  onClear,
}: {
  products: CatalogCard[];
  onClear: () => void;
}) {
  const reduce = useReducedMotion();
  if (products.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
        <p className="font-semibold">No deals match these filters.</p>
        <p className="mt-1 text-sm text-[#777]">Try another category, price, or brand. The shop only lists products that are actually on sale.</p>
        <button type="button" onClick={onClear} className="mt-3 text-sm font-bold text-[#8a5a00] underline">
          Clear filters
        </button>
      </div>
    );
  }

  return (
    <motion.div
      className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6"
      initial="hidden"
      animate="show"
      variants={{ show: { transition: { staggerChildren: reduce ? 0 : 0.05 } } }}
    >
      {products.map((product) => (
        <DealProductCard key={product.id} product={product} />
      ))}
    </motion.div>
  );
}
