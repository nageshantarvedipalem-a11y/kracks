"use client";

import { ProductGrid } from "@/components/shop/product-grid";
import type { CatalogCard } from "@/lib/deals";

/**
 * Offers renders the same card as the home page and Trending Products (see ProductGrid); only the
 * empty state is different, because here it means "these filters matched nothing".
 */
export function DealsProductGrid({
  products,
  loading = false,
  onClear,
}: {
  products: CatalogCard[];
  loading?: boolean;
  onClear: () => void;
}) {
  if (!loading && products.length === 0) {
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

  return <ProductGrid products={products} loading={loading} skeletons={12} />;
}
