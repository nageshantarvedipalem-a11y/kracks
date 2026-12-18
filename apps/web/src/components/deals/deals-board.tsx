"use client";

import { useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Percent } from "lucide-react";
import { DealCategories } from "@/components/deals/deal-categories";
import { DealPriceFilters } from "@/components/deals/deal-price-filters";
import { DealsHero } from "@/components/deals/deals-hero";
import { DealsProductGrid } from "@/components/deals/deals-product-grid";
import { CategoryCircles } from "@/components/shop/home/category-circles";
import { MarketplaceBenefits } from "@/components/deals/marketplace-benefits";
import { PromotionalBanner } from "@/components/deals/promotional-banner";
import { TopBrandDeals } from "@/components/deals/top-brand-deals";
import { DEAL_LANES, DEAL_SORTS,
  PRICE_FILTERS,
  filterDeals,
  laneFor,
  maxDiscount,
  maxDiscountForQuery,
  sortDeals,
  type CatalogCard,
  type DealLane,
  type DealSort,
} from "@/lib/deals";

export function DealsBoard({ products, loading = false, error }: { products: CatalogCard[]; loading?: boolean; error?: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const q = params.get("q") ?? "";
  const lane = (DEAL_LANES.some((item) => item.id === params.get("lane")) ? params.get("lane") : "all") as DealLane;
  const price = PRICE_FILTERS.some((item) => item.id === params.get("price")) ? params.get("price")! : "all";
  const brand = params.get("brand") ?? "";
  const sort = (DEAL_SORTS.some((item) => item.id === params.get("sort")) ? params.get("sort") : "featured") as DealSort;

  function update(next: Record<string, string | null>) {
    const query = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(next)) {
      if (!value) query.delete(key);
      else query.set(key, value);
    }
    const search = query.toString();
    router.replace(search ? `/deals?${search}` : "/deals", { scroll: false });
  }

  function scrollToDeals() {
    document.getElementById("todays-deals")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  const visible = useMemo(() => sortDeals(filterDeals(products, { q, lane, price, brand }), sort), [products, q, lane, price, brand, sort]);
  const sellers = useMemo(() => {
    const seen = new Map<string, string>();
    for (const product of products) {
      const id = product.sellerName.toLowerCase().split(/[^a-z0-9]+/).find((word) => word.length > 2);
      if (id && !seen.has(id)) seen.set(id, product.sellerName);
    }
    return [...seen].map(([id, name]) => ({ id, name }));
  }, [products]);
  const brandOffers = useMemo(() => {
    const ids = sellers.map((seller) => seller.id);
    return Object.fromEntries(ids.map((id) => [id, maxDiscountForQuery(products, id)]));
  }, [products, sellers]);
  const images = useMemo(() => {
    const map: Partial<Record<DealLane, string>> = {};
    for (const product of products) {
      const key = laneFor(product.categorySlug);
      if (key !== "other" && product.imageUrl && !map[key]) map[key] = product.imageUrl;
    }
    return map;
  }, [products]);

  return (
    // Same width and rhythm as the home page, Trending Products and the category pages.
    <div className="mx-auto max-w-[1280px] space-y-10 px-4 py-8">
      <DealsHero maxOff={maxDiscount(products)} endsAt="" onExplore={scrollToDeals} />
      {/* The same row the home page and the category pages show. className is emptied because this
          page already supplies the 1280px gutter. */}
      <CategoryCircles heading="Shop by category" className="" />
      <DealCategories lanes={DEAL_LANES} selected={lane} onSelect={(next) => update({ lane: next === "all" ? null : next })} />

      <section id="todays-deals" className="scroll-mt-28">
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-[#0b1a45]">
            <Percent size={18} className="text-[#F5B400]" /> Today&apos;s Best Deals
            {loading ? null : <span className="text-sm font-semibold text-[#888]">{visible.length}</span>}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <DealPriceFilters filters={PRICE_FILTERS} selected={price} onSelect={(id) => update({ price: id === "all" ? null : id })} />
            <label className="text-sm font-semibold text-[#444]">
              <span className="sr-only">Sort deals</span>
              <select
                value={sort}
                onChange={(event) => update({ sort: event.target.value === "featured" ? null : event.target.value })}
                className="h-9 rounded-full bg-white px-3 text-sm font-semibold ring-1 ring-[#ececec] outline-none focus:ring-2 focus:ring-[#ffc928]"
              >
                {DEAL_SORTS.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        {error ? <p className="rounded-2xl bg-white p-4 text-sm">{error}</p> : null}
        {q ? <p className="mb-3 text-sm text-[#666]">Showing deals for “{q}”.</p> : null}
        <DealsProductGrid products={visible} loading={loading} onClear={() => router.replace("/deals", { scroll: false })} />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <PromotionalBanner
          title="Cooking Tools Mega Deals"
          offer={maxDiscount(products, "cooking-tools") > 0 ? `Up to ${maxDiscount(products, "cooking-tools")}% OFF` : ""}
          action="Shop Now →"
          className="bg-gradient-to-r from-[#0b1a45] to-[#23408f]"
          image={images["cooking-tools"]}
          onClick={() => {
            update({ lane: "cooking-tools", brand: null });
            scrollToDeals();
          }}
        />
        <PromotionalBanner
          title="Kitchen Organizer Super Offers"
          offer={maxDiscount(products, "kitchen-organizers") > 0 ? `Up to ${maxDiscount(products, "kitchen-organizers")}% OFF` : ""}
          action="Shop Now →"
          className="bg-gradient-to-r from-[#c98500] to-[#f5b400]"
          image={images["kitchen-organizers"]}
          onClick={() => {
            update({ lane: "kitchen-organizers", brand: null });
            scrollToDeals();
          }}
        />
      </section>

      <TopBrandDeals selected={brand} offers={brandOffers} sellers={sellers} onSelect={(id) => { update({ brand: id || null }); scrollToDeals(); }} />
      <MarketplaceBenefits />
    </div>
  );
}
