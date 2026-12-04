"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ProductCard } from "@/components/shop/product-card";
import { api } from "@/lib/api";

type Card = Parameters<typeof ProductCard>[0]["product"] & { id: string };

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
      <h1 className="font-display text-5xl">Search</h1>
      <p className="mt-2 text-[var(--muted-foreground)]">{q ? `Results for “${q}”` : "Type in the search box to look across sellers."}</p>
      {error ? <p className="mt-8">{error}</p> : null}
      {items === null && !error ? <p className="mt-8 text-[var(--muted-foreground)]">Searching…</p> : null}
      {items?.length === 0 ? <p className="mt-8">No matches. Try a shorter word, or browse a category.</p> : null}
      <div className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-3">
        {items?.map((product) => (
          <ProductCard key={product.id} product={product} />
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
