"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ProductTile, type TileProduct } from "@/components/shop/home/product-tile";
import { api } from "@/lib/api";

type Card = TileProduct;

function SearchResults() {
  const q = useSearchParams().get("q") ?? "";
  const [items, setItems] = useState<Card[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setItems(null);
    setError("");
    api<{ items: Card[] }>(`/search?q=${encodeURIComponent(q)}`)
      .then((data) => setItems(data.items))
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Search is unavailable."));
  }, [q]);

  return (
    <div>
      <h1 className="text-[30px] font-black text-[#0b1a45] sm:text-[36px]">
        Search
        <span className="kx-underline mt-2 block h-1 w-20 rounded-full bg-gradient-to-r from-[#f5b400] to-[#ffd23f]" />
      </h1>
      <p className="mt-2 text-[var(--muted-foreground)]">{q ? `Results for “${q}”` : "Type in the search box to look across sellers."}</p>
      {error ? <p className="mt-8">{error}</p> : null}
      {items === null && !error ? <p className="mt-8 text-[var(--muted-foreground)]">Searching…</p> : null}
      {items?.length === 0 ? <p className="mt-8">No matches. Try a shorter word, or browse a category.</p> : null}
      <div className="kx-stagger mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {items?.map((product, index) => (
          <ProductTile key={product.id} product={product} index={index} />
        ))}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<p className="text-[var(--muted-foreground)]">Searching…</p>}>
      <SearchResults />
    </Suspense>
  );
}
