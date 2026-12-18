"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Heart, ShoppingCart, Store, Tag, Trash2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";
import { addToCart, saveWishlist } from "@/lib/shopping";

export interface WishlistItem {
  variantId: string;
  title: string;
  slug: string;
  label: string;
  pricePaise: number;
  /** Older API builds did not send these; the card copes without them. */
  mrpPaise?: number;
  imageUrl: string | null;
  sellerName: string;
  categorySlug?: string | null;
  brand?: string | null;
  available: number;
}

export function WishlistView() {
  const reduce = useReducedMotion();
  const [items, setItems] = useState<WishlistItem[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    api<WishlistItem[]>("/wishlist")
      .then(setItems)
      .catch(() => setItems([]));
  }, []);

  useEffect(() => {
    load();
    window.addEventListener("kracs-wishlist", load);
    return () => window.removeEventListener("kracs-wishlist", load);
  }, [load]);

  async function remove(item: WishlistItem) {
    setBusy(item.variantId);
    // Take the card out straight away so the exit animation plays; the event reload confirms it.
    setItems((current) => (current ?? []).filter((row) => row.variantId !== item.variantId));
    try {
      await saveWishlist(item.variantId);
      setNote(`Removed ${item.title}`);
    } catch {
      load();
    } finally {
      setBusy(null);
      window.setTimeout(() => setNote(""), 2600);
    }
  }

  async function moveToCart(item: WishlistItem) {
    setBusy(item.variantId);
    try {
      if (await addToCart(item.variantId)) setNote(`${item.title} added to your cart`);
    } catch (error) {
      setNote(error instanceof Error ? error.message : "That item could not be added.");
    } finally {
      setBusy(null);
      window.setTimeout(() => setNote(""), 2600);
    }
  }

  if (!items) {
    return (
      <div className="space-y-6">
        <Header count={null} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="kracs-shimmer h-48 rounded-3xl ring-1 ring-[#eceef4]" />
          ))}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="space-y-6">
        <Header count={0} />
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#fff1f3]">
            <Heart size={28} className="text-[#e11d48]" />
          </span>
          <p className="mt-4 text-lg font-bold text-[#0b1a45]">Nothing saved yet</p>
          <p className="mt-1 text-sm text-[#5b6478]">Tap the heart on any product and it will wait for you here.</p>
          <Link href="/trending" className="mt-5 inline-flex rounded-full bg-gradient-to-b from-[#ffd23f] to-[#f5a800] px-6 py-2.5 text-sm font-extrabold text-[#0b1a45]">
            Browse trending products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Header count={items.length} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence initial={false}>
          {items.map((item, index) => {
            const mrp = item.mrpPaise ?? 0;
            const off = mrp > item.pricePaise ? Math.round((1 - item.pricePaise / mrp) * 100) : 0;
            const inStock = item.available > 0;
            return (
              <motion.article
                key={item.variantId}
                layout
                initial={reduce ? false : { opacity: 0, y: 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.92, transition: { duration: 0.2 } }}
                transition={{ duration: 0.32, delay: reduce ? 0 : Math.min(index, 6) * 0.045, ease: [0.22, 1, 0.36, 1] }}
                className="flex gap-4 rounded-3xl bg-white p-4 shadow-[0_10px_30px_-18px_rgba(11,26,69,0.45)] ring-1 ring-[#eceef4]"
              >
                <Link
                  href={`/p/${item.slug}`}
                  className="relative grid h-32 w-32 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[#f5f6fa] sm:h-36 sm:w-36"
                >
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                  ) : (
                    <Tag size={26} className="text-[#b9bfd0]" />
                  )}
                  {off > 0 ? (
                    <span className="absolute left-2 top-2 rounded-md bg-[#e5262c] px-2 py-0.5 text-[11px] font-bold text-white shadow-sm">{off}% OFF</span>
                  ) : null}
                </Link>

                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="flex items-center gap-1.5 truncate text-[11px] font-semibold uppercase tracking-wide text-[#8a90a3]">
                    <Store size={12} /> {item.sellerName}
                  </p>
                  <Link href={`/p/${item.slug}`} className="mt-1 line-clamp-2 text-[15px] font-bold leading-snug text-[#1b2238] hover:text-[#0b1a45]">
                    {item.title}
                  </Link>
                  <p className="mt-1 truncate text-xs text-[#5b6478]">
                    {item.label}
                    {item.brand ? ` · ${item.brand}` : ""}
                  </p>

                  <p className="mt-2 leading-tight">
                    <span className="text-lg font-black text-[#0b1a45]">{inr(item.pricePaise)}</span>
                    {off > 0 ? <span className="ml-1.5 text-xs text-[#9aa0b2] line-through">{inr(mrp)}</span> : null}
                  </p>

                  <p className={`mt-1 text-[11px] font-bold ${inStock ? "text-[#1aa34a]" : "text-[#e11d48]"}`}>
                    {inStock ? (item.available <= 5 ? `Only ${item.available} left` : "In stock") : "Sold out"}
                  </p>

                  <div className="mt-auto flex items-center gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => moveToCart(item)}
                      disabled={!inStock || busy === item.variantId}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-[#ffd23f] to-[#f5a800] px-4 py-2 text-[13px] font-extrabold text-[#0b1a45] transition enabled:hover:-translate-y-0.5 disabled:opacity-50"
                    >
                      <ShoppingCart size={15} strokeWidth={2.6} /> Move to cart
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(item)}
                      disabled={busy === item.variantId}
                      aria-label={`Remove ${item.title} from wishlist`}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#f1d4d8] text-[#e11d48] transition hover:bg-[#fff1f3] disabled:opacity-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {note ? (
          <motion.p
            role="status"
            initial={reduce ? undefined : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0 }}
            className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#0b1a45] px-4 py-2 text-sm font-semibold text-white shadow-lg"
          >
            {note}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function Header({ count }: { count: number | null }) {
  return (
    <header>
      <h1 className="flex items-center gap-3 text-[30px] font-black text-[#0b1a45] sm:text-[36px]">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#fff1f3]">
          <Heart size={22} className="fill-[#e11d48] text-[#e11d48]" />
        </span>
        Wishlist
        {count ? <span className="text-base font-bold text-[#8a90a3]">{count} saved</span> : null}
      </h1>
      <p className="mt-2 text-sm text-[#5b6478]">Everything you have saved, with its price, seller and stock.</p>
    </header>
  );
}
