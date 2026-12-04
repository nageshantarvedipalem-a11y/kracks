"use client";

import { useEffect, useState } from "react";
import { ProductCard } from "@/components/shop/product-card";
import { api } from "@/lib/api";
import { useRouteParam } from "@/lib/route-param";

type Card = Parameters<typeof ProductCard>[0]["product"] & { id: string };

export function CategoryView() {
  const slug = useRouteParam("slug", 1);
  const [items, setItems] = useState<Card[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!slug) return;
    setItems(null);
    api<{ items: Card[] }>(`/products?category=${encodeURIComponent(slug)}`)
      .then((data) => setItems(data.items))
      .catch((caught) => setError(caught instanceof Error ? caught.message : "This aisle could not be loaded."));
  }, [slug]);

  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-accent">Category</p>
      <h1 className="mt-2 font-display text-5xl capitalize">{slug ? slug.replaceAll("-", " ") : ""}</h1>
      {error ? <p className="mt-8">{error}</p> : null}
      {items === null && !error ? <p className="mt-8 text-[var(--muted-foreground)]">Loading…</p> : null}
      {items?.length === 0 ? <p className="mt-8 text-[var(--muted-foreground)]">No products in this aisle yet.</p> : null}
      <div className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-3">
        {items?.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </div>
  );
}
