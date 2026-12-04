"use client";

import { useEffect, useState } from "react";
import { RouteLoading } from "@/components/motion/route-loading";
import { DealsBoard } from "@/components/deals/deals-board";
import { api } from "@/lib/api";
import type { CatalogCard } from "@/lib/deals";

export function DealsLoader() {
  const [products, setProducts] = useState<CatalogCard[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ items: CatalogCard[] }>("/products?sort=popular")
      .then((data) => setProducts(data.items))
      .catch((caught) => {
        setProducts([]);
        setError(caught instanceof Error ? caught.message : "Deals are unavailable.");
      });
  }, []);

  if (products === null) return <RouteLoading />;
  return <DealsBoard products={products} error={error} />;
}
