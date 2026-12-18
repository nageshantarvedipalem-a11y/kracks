"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Flame, TrendingUp } from "lucide-react";
import { ProductGrid } from "@/components/shop/product-grid";
import type { TileProduct } from "@/components/shop/home/product-tile";
import { api } from "@/lib/api";

interface Page {
  items: TileProduct[];
  total: number;
  page: number;
  pages: number;
}

/**
 * Trending Products has its own route. It used to be /deals?sort=popular, which rendered the Offers
 * page unchanged, so going there from Offers looked like nothing happened.
 */
export default function TrendingPage() {
  const [items, setItems] = useState<TileProduct[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    setLoading(true);
    api<Page>(`/products?sort=popular&page=${page}`)
      .then((data) => {
        if (!live) return;
        setItems((current) => (page === 1 ? data.items : [...current, ...data.items]));
        setPages(data.pages);
        setTotal(data.total);
      })
      .catch((caught) => {
        if (!live) return;
        console.error("Trending products failed to load:", caught);
        setError("Products are taking a moment to load. Please refresh the page in a little while.");
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [page]);

  const first = loading && items.length === 0;

  return (
    <div className="space-y-6">
      <header className="overflow-hidden rounded-3xl bg-gradient-to-r from-[#0b1a45] to-[#23408f] px-6 py-7 text-white sm:px-9">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-[#ffd23f]">
          <Flame size={15} /> Most bought this week
        </p>
        <h1 className="mt-2 text-[30px] font-black leading-tight sm:text-[38px]">Trending Products</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-white/85">
          The kitchen hacks and life hacks our shoppers are buying most, ordered by how many have sold.
        </p>
        <Link
          href="/deals"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-[#ffd23f] to-[#f5a800] px-6 py-2.5 text-sm font-extrabold text-[#0b1a45]"
        >
          See today&apos;s offers
        </Link>
      </header>

      <div className="flex items-end justify-between gap-4">
        <h2 className="flex items-center gap-2 text-xl font-extrabold text-[#0b1a45]">
          <TrendingUp size={18} className="text-[#f5b400]" /> Best sellers
          {total > 0 ? <span className="text-sm font-semibold text-[#8a90a3]">{total}</span> : null}
        </h2>
      </div>

      {error ? <p className="rounded-2xl bg-white px-4 py-3 text-sm">{error}</p> : null}

      <ProductGrid products={items} loading={first} empty="No trending products yet. Check back soon." />

      {page < pages ? (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={loading}
            onClick={() => setPage((value) => value + 1)}
            className="rounded-full border border-[#f5d27a] bg-[#fff8e6] px-6 py-2.5 text-sm font-bold text-[#7a5200] transition-colors hover:border-[#f5b400] hover:bg-[#ffd23f] hover:text-[#0b1a45] disabled:opacity-60"
          >
            {loading ? "Loading…" : "Show more"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
