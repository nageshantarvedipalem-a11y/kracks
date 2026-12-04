import { Suspense } from "react";
import type { Metadata } from "next";
import { RouteLoading } from "@/components/motion/route-loading";
import { DealsBoard } from "@/components/deals/deals-board";
import { serverGet } from "@/lib/api";
import type { CatalogCard } from "@/lib/deals";

export const metadata: Metadata = {
  title: "Deals of the Day",
  description: "Flash sales and multi-seller deals on KRACS. Filter by category, price, and brand.",
};

export default async function DealsPage() {
  let products: CatalogCard[] = [];
  let error = "";
  try {
    const data = await serverGet<{ items: CatalogCard[] }>("/products?sort=popular");
    products = data.items;
  } catch (caught) {
    error = caught instanceof Error ? caught.message : "Deals are unavailable.";
  }

  return (
    <Suspense fallback={<RouteLoading />}>
      <DealsBoard products={products} error={error} />
    </Suspense>
  );
}
