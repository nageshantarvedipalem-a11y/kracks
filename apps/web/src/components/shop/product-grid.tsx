"use client";

import { ProductTile, type TileProduct } from "@/components/shop/home/product-tile";

/**
 * The shop's one product grid. The home rows, Trending Products and Offers all render through this,
 * so a card looks and behaves the same wherever it appears.
 */
export function ProductGrid({
  products,
  loading = false,
  skeletons = 12,
  empty = "Products will show here once sellers publish them.",
  offset = 0,
}: {
  products: TileProduct[];
  loading?: boolean;
  skeletons?: number;
  empty?: string;
  offset?: number;
}) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: skeletons }).map((_, index) => (
          <div key={index} className="kracs-shimmer aspect-[3/4] rounded-2xl ring-1 ring-[#eceef4]" />
        ))}
      </div>
    );
  }
  if (products.length === 0) {
    return <p className="rounded-2xl bg-white p-5 text-sm text-[#5b6478]">{empty}</p>;
  }
  return (
    <div className="kx-stagger grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
      {products.map((product, index) => (
        <ProductTile key={product.id} product={product} index={index + offset} />
      ))}
    </div>
  );
}
