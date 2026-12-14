"use client";

import Link from "next/link";
import { useState } from "react";
import { ShoppingCart, Star } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { WishlistButton } from "@/components/shop/wishlist-button";
import { addToCart } from "@/lib/shopping";
import { inr } from "@/lib/format";
import { discountPercent, type CatalogCard } from "@/lib/deals";

export function DealProductCard({
  product,
}: {
  product: CatalogCard;
}) {
  const reduce = useReducedMotion();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const off = discountPercent(product.pricePaise, product.mrpPaise);

  async function add() {
    if (!product.variantId || !product.inStock) return;
    setPending(true);
    setNote(null);
    try {
      const added = await addToCart(product.variantId);
      if (added) setNote({ ok: true, text: "Added to cart" });
    } catch (error) {
      setNote({ ok: false, text: error instanceof Error ? error.message : "Could not add" });
    } finally {
      setPending(false);
    }
  }

  return (
    <motion.article
      variants={{ hidden: { opacity: 0, y: reduce ? 0 : 12 }, show: { opacity: 1, y: 0 } }}
      whileHover={reduce ? undefined : { y: -4 }}
      className="kx-lift flex h-full flex-col rounded-2xl border border-[#eceef4] bg-white p-3 shadow-[0_8px_24px_rgba(20,20,20,0.05)]"
    >
      <div className="relative">
        {off > 0 ? (
          <span className="absolute left-0 top-0 z-10 rounded-md bg-[#ff4d4f] px-1.5 py-0.5 text-[10px] font-bold text-white">{off}% OFF</span>
        ) : null}
        <WishlistButton variantId={product.variantId} title={product.title} className="absolute right-0 top-0 z-10" />
        <Link href={`/p/${product.slug}`} className="grid aspect-square place-items-center overflow-hidden rounded-xl bg-[#f5f6fa]">
          {product.imageUrl ? (
            <img src={product.imageUrl} alt="" loading="lazy" className="h-full w-full object-contain p-2 transition duration-300 hover:scale-105" />
          ) : null}
        </Link>
      </div>
      <p className="mt-3 flex items-center gap-1 text-xs text-[#666]">
        {product.rating != null ? <Star size={12} className="fill-[#ffc928] text-[#ffc928]" /> : null}
        <span className="font-semibold text-[#222]">{product.rating != null ? product.rating.toFixed(1) : "New"}</span>
        {product.reviewCount ? <span>({product.reviewCount})</span> : null}
        <span className="truncate text-[#999]">· {product.sellerName}</span>
      </p>
      <Link href={`/p/${product.slug}`} className="mt-1 line-clamp-2 min-h-10 text-sm font-semibold text-[#222]">
        {product.title}
      </Link>
      <p className="mt-2 text-base font-extrabold text-[#0b1a45]">
        {inr(product.pricePaise)}{" "}
        {off > 0 ? <span className="text-xs font-medium text-[#8a90a3] line-through">{inr(product.mrpPaise)}</span> : null}
      </p>
      <p className={`mt-1 text-xs font-semibold ${product.inStock ? "text-[#1aa34a]" : "text-[#e11d48]"}`}>
        {product.inStock ? "In Stock" : "Sold out"}
      </p>
      <button
        type="button"
        onClick={add}
        disabled={!product.inStock || !product.variantId || pending}
        className="mt-auto flex items-center justify-center gap-1.5 rounded-xl bg-[#ffc928] px-3 py-2 text-sm font-bold text-[#0b1a45] transition enabled:hover:bg-[#ffb300] disabled:opacity-50"
      >
        <ShoppingCart size={15} /> {pending ? "Adding…" : "Add to Cart"}
      </button>
      {note ? <p className={`mt-1 text-center text-[11px] font-semibold ${note.ok ? "text-[#1aa34a]" : "text-[#b42318]"}`} role="status">{note.text}</p> : null}
    </motion.article>
  );
}
