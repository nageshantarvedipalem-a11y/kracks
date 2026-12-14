"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { CategoryCircles } from "@/components/shop/home/category-circles";
import { HeroBanner } from "@/components/shop/home/hero-banner";
import { ProductTile, type TileProduct } from "@/components/shop/home/product-tile";
import { api } from "@/lib/api";

interface HomePayload {
  categories: Array<{ id: string; name: string; slug: string }>;
  fresh: TileProduct[];
  popular: TileProduct[];
}

export default function HomePage() {
  const [data, setData] = useState<HomePayload | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<HomePayload>("/home")
      .then(setData)
      .catch((caught) => {
        // Technical details go to the console; shoppers get a plain message.
        console.error("Home data failed to load:", caught);
        setError("Products are taking a moment to load. Please refresh the page in a little while.");
      });
  }, []);

  const trending = data?.popular ?? [];
  const fresh = data ? data.fresh.filter((item) => !trending.slice(0, 6).some((top) => top.id === item.id)) : [];

  return (
    <div className="bg-[#f5f6fa]">
      <HeroBanner />

      <div className="space-y-12 py-8">
        <Reveal>
          <CategoryCircles />
        </Reveal>

        {error ? <p className="mx-auto max-w-[1280px] rounded-2xl bg-white px-4 py-3 text-sm">{error}</p> : null}

        <Reveal>
          <ProductRow id="trending" title="Trending Products" href="/deals?sort=popular" products={trending} loading={!data && !error} />
        </Reveal>

        {fresh.length > 0 ? (
          <Reveal>
            <ProductRow id="new" title="New Arrivals" href="/search" products={fresh} offset={2} />
          </Reveal>
        ) : null}
      </div>
    </div>
  );
}

function ProductRow({
  id,
  title,
  href,
  products,
  loading,
  offset = 0,
}: {
  id: string;
  title: string;
  href: string;
  products: TileProduct[];
  loading?: boolean;
  offset?: number;
}) {
  return (
    <section id={id} className="mx-auto max-w-[1280px] px-4">
      <div className="mb-5 flex items-end justify-between gap-4">
        <h2 className="text-[24px] font-black text-[#0b1a45] sm:text-[28px]">
          {title}
          <span className="kx-underline mt-1.5 block h-1 w-16 rounded-full bg-gradient-to-r from-[#f5b400] to-[#ffd23f]" />
        </h2>
        <Link
          href={href}
          className="kx-more inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#f5d27a] bg-[#fff8e6] px-4 py-2 text-sm font-bold text-[#7a5200] transition-colors hover:border-[#f5b400] hover:bg-[#ffd23f] hover:text-[#0b1a45]"
        >
          View All <ArrowRight size={16} />
        </Link>
      </div>
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="kracs-shimmer aspect-[3/4] rounded-2xl ring-1 ring-[#eceef4]" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <p className="rounded-2xl bg-white p-5 text-sm text-[#5b6478]">Products will show here once sellers publish them.</p>
      ) : (
        <div className="kx-stagger grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {products.slice(0, 6).map((product, index) => (
            <ProductTile key={product.id} product={product} index={index + offset} />
          ))}
        </div>
      )}
    </section>
  );
}
