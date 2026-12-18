"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { CategoryCircles } from "@/components/shop/home/category-circles";
import { ProductTile, type TileProduct } from "@/components/shop/home/product-tile";
import { api } from "@/lib/api";
import { useRouteParam } from "@/lib/route-param";

export function CategoryView() {
  const slug = useRouteParam("slug", 1);
  const [items, setItems] = useState<TileProduct[] | null>(null);
  const [error, setError] = useState("");
  const [realName, setRealName] = useState<{ slug: string; name: string } | null>(null);
  // The category's own name from the shop (slugs can outlive names, e.g. home-essentials is "Kitchen Essentials").
  const name =
    realName?.slug === slug ? realName.name : slug ? slug.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ") : "";

  useEffect(() => {
    if (name) document.title = `${name} · KRACS`;
  }, [name]);

  useEffect(() => {
    if (!slug) return;
    setItems(null);
    setError("");
    api<Array<{ slug: string; name: string }>>("/categories")
      .then((rows) => {
        const match = rows.find((row) => row.slug === slug);
        if (match) setRealName({ slug, name: match.name });
      })
      .catch(() => undefined);
    api<{ items: TileProduct[] }>(`/products?category=${encodeURIComponent(slug)}`)
      .then((data) => setItems(data.items))
      .catch((caught) => {
        console.error("Category failed to load:", caught);
        setError("Products are taking a moment to load. Please refresh the page in a little while.");
      });
  }, [slug]);

  return (
    <div>
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-[#5b6478]">
        <Link href="/" className="hover:text-[#0b1a45]">Home</Link>
        <ChevronRight size={14} />
        <span className="font-semibold text-[#0b1a45]">{name}</span>
      </nav>
      <h1 className="mt-3 text-[30px] font-black text-[#0b1a45] sm:text-[36px]">
        {name}
        <span className="kx-underline mt-2 block h-1 w-20 rounded-full bg-gradient-to-r from-[#f5b400] to-[#ffd23f]" />
      </h1>
      {error ? <p className="mt-8 rounded-2xl bg-white p-5 text-sm">{error}</p> : null}
      {items === null && !error ? (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-white ring-1 ring-[#eceef4]" />
          ))}
        </div>
      ) : null}
      {items?.length === 0 ? <p className="mt-8 rounded-2xl bg-white p-5 text-sm text-[#5b6478]">No products in this category yet.</p> : null}
      {items && items.length > 0 ? (
        <div className="kx-stagger mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((product, index) => (
            <ProductTile key={product.id} product={product} index={index} />
          ))}
        </div>
      ) : null}

      {/* The same row the home and Offers pages carry. Here it also shows where you are: the tile
          for this category stays lit, and the rest are one tap away. */}
      <div className="mt-14 border-t border-[#e6e9f2] pt-10">
        <CategoryCircles heading="Browse other categories" className="" />
      </div>
    </div>
  );
}
