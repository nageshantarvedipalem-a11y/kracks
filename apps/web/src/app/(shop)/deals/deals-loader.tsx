"use client";

import { useEffect, useState } from "react";
import { DealsBoard } from "@/components/deals/deals-board";
import { api } from "@/lib/api";
import type { CatalogCard } from "@/lib/deals";

/**
 * The board (hero, category rail, filters) renders straight away and the grid shows skeletons while
 * the products arrive. It used to hold the whole page back behind a full-screen loader, which made
 * opening Offers feel slow.
 */
export function DealsLoader() {
  const [products, setProducts] = useState<CatalogCard[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    api<{ items: CatalogCard[] }>("/products?sort=popular")
      .then((data) => {
        if (live) setProducts(data.items);
      })
      .catch((caught) => {
        if (!live) return;
        setProducts([]);
        setError(caught instanceof Error ? caught.message : "Deals are unavailable.");
      });
    return () => {
      live = false;
    };
  }, []);

  return <DealsBoard products={products ?? []} loading={products === null} error={error} />;
}
