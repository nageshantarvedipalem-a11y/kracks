"use client";

import Link from "next/link";
import { useState } from "react";
import { Eye, ShoppingCart } from "lucide-react";
import { WishlistButton } from "@/components/shop/wishlist-button";
import { inr } from "@/lib/format";
import { addToCart } from "@/lib/shopping";

export interface TileProduct {
  id: string;
  title: string;
  slug: string;
  imageUrl: string | null;
  pricePaise: number;
  mrpPaise: number;
  sellerName: string;
  variantId: string | null;
  inStock: boolean;
}

const badgeTone: Record<string, string> = {
  "Best Seller": "bg-[#f58a07]",
  New: "bg-[#16a34a]",
  "Hot Deal": "bg-[#e5262c]",
  Trending: "bg-[#2563eb]",
};

/** Badge shown on a tile: a real discount wins, otherwise a rotating label like the client design. */
export function tileBadge(product: TileProduct, index: number) {
  const off = product.mrpPaise > product.pricePaise ? Math.round((1 - product.pricePaise / product.mrpPaise) * 100) : 0;
  if (index % 5 === 1 && off > 0) return { label: `${off}% OFF`, tone: "bg-[#e5262c]" };
  const label = ["Best Seller", "Trending", "New", "Hot Deal", "Trending"][index % 5];
  return { label, tone: badgeTone[label] };
}

export function ProductTile({ product, index }: { product: TileProduct; index: number }) {
  const [note, setNote] = useState("");
  const [bump, setBump] = useState(0);
  const badge = tileBadge(product, index);
  const off = product.mrpPaise > product.pricePaise ? Math.round((1 - product.pricePaise / product.mrpPaise) * 100) : 0;

  async function add() {
    if (!product.variantId) return;
    setNote("");
    try {
      if (await addToCart(product.variantId)) {
        setNote("Added to cart");
        setBump((value) => value + 1);
      }
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Could not add");
    }
  }

  return (
    <article className="kx-card group relative flex flex-col rounded-2xl bg-white p-3 shadow-[0_10px_30px_-18px_rgba(11,26,69,0.45)] ring-1 ring-[#eceef4]">
      <span className={`kx-badge absolute left-3 top-3 z-10 rounded-md px-2 py-1 text-[11px] font-bold text-white shadow-sm ${badge.tone}`}>{badge.label}</span>
      <WishlistButton variantId={product.variantId ?? undefined} title={product.title} className="absolute right-2 top-2 z-10" />
      <Link href={`/p/${product.slug}`} className="block">
        <div className="kx-card-media grid aspect-square place-items-center overflow-hidden rounded-xl bg-[#f5f6fa]">
          {product.imageUrl ? <img src={product.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" /> : null}
          <span className="kx-quick absolute inset-x-3 bottom-3 hidden items-center justify-center gap-1.5 rounded-full bg-[#0b1a45]/90 py-2 text-[12px] font-bold text-white backdrop-blur sm:flex">
            <Eye size={14} /> Quick view
          </span>
        </div>
        <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-[#8a90a3]">{product.sellerName}</p>
        <h3 className="mt-1 line-clamp-2 min-h-10 text-[14px] font-bold leading-snug text-[#1b2238]">{product.title}</h3>
      </Link>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p className="leading-tight">
          <span className="kx-price text-lg font-black text-[#0b1a45]">{inr(product.pricePaise)}</span>
          {off > 0 ? (
            <span className="ml-1.5 text-xs text-[#9aa0b2] line-through">{inr(product.mrpPaise)}</span>
          ) : null}
        </p>
        <button
          type="button"
          onClick={add}
          disabled={!product.inStock || !product.variantId}
          key={bump}
          aria-label={`Add ${product.title} to cart`}
          className={`kx-cart-btn ${bump ? "kx-added" : ""} grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-b from-[#ffd23f] to-[#f5a800] text-[#0b1a45] shadow disabled:opacity-40`}
        >
          <ShoppingCart size={16} strokeWidth={2.6} />
        </button>
      </div>
      {!product.inStock ? <p className="mt-1 text-[11px] font-semibold text-[#e5262c]">Out of stock</p> : null}
      {note ? <p className="kracs-pop mt-1 text-[11px] font-semibold text-[#16a34a]">{note}</p> : null}
    </article>
  );
}
