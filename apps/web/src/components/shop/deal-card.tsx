"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Star } from "lucide-react";
import { addToCart } from "@/lib/shopping";
import { inr } from "@/lib/format";
import { WishlistButton } from "@/components/shop/wishlist-button";

export function DealCard({
  product,
}: {
  product: {
    title: string;
    slug: string;
    imageUrl: string | null;
    pricePaise: number;
    mrpPaise: number;
    sellerName: string;
    variantId?: string;
  };
}) {
  const [note, setNote] = useState("");
  const off = product.mrpPaise > product.pricePaise ? Math.round((1 - product.pricePaise / product.mrpPaise) * 100) : 0;

  async function add(event: React.MouseEvent) {
    event.preventDefault();
    if (!product.variantId) return;
    setNote("");
    try {
      const added = await addToCart(product.variantId);
      if (added) setNote("Added");
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Could not add");
    }
  }

  return (
    <article className="kracs-card group relative rounded-2xl border border-[#f0f0f0] bg-white p-3 shadow-[0_8px_24px_rgba(20,20,20,0.04)]">
      <WishlistButton variantId={product.variantId} title={product.title} className="absolute right-2 top-2 z-10" />
      <Link href={`/p/${product.slug}`} className="block">
        <div className="grid aspect-square place-items-center rounded-xl bg-[#fafafa]">
          {product.imageUrl ? <img src={product.imageUrl} alt="" className="kracs-zoom h-28 w-28 object-contain" /> : null}
        </div>
        <p className="mt-3 flex items-center gap-1 text-xs text-[#666]">
          <Star size={12} className="fill-[#FFC107] text-[#FFC107]" />
          <span className="font-semibold text-[#222]">{product.sellerName}</span>
        </p>
        <h3 className="mt-1 line-clamp-2 min-h-10 text-sm font-semibold text-[#222]">{product.title}</h3>
      </Link>
      <div className="mt-2 flex items-end justify-between gap-2">
        <div>
          <p className="text-base font-extrabold text-[#1a1a1a]">{inr(product.pricePaise)}</p>
          {off > 0 ? <p className="text-xs text-[#9a9a9a] line-through">{inr(product.mrpPaise)}</p> : null}
          {off > 0 ? <p className="text-xs font-bold text-[#1aa34a]">{off}% OFF</p> : null}
        </div>
        <button type="button" onClick={add} aria-label={`Add ${product.title}`} className="grid h-8 w-8 place-items-center rounded-full bg-[#FFC107] text-[#1a1a1a]">
          <Plus size={16} strokeWidth={3} />
        </button>
      </div>
      {note ? <p className="kracs-pop mt-1 text-[11px] text-[#1aa34a]">{note}</p> : null}
    </article>
  );
}
