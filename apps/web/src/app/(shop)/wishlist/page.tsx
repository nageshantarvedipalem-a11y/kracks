"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";

interface Item { variantId: string; title: string; slug: string; label: string; pricePaise: number; imageUrl: string | null; sellerName: string; available: number }

export default function WishlistPage() {
  const [items, setItems] = useState<Item[] | null>(null);
  useEffect(() => { api<Item[]>("/wishlist").then(setItems).catch(() => setItems([])); }, []);
  if (!items) return <p>Loading wishlist…</p>;
  return (
    <div>
      <h1 className="text-[30px] font-black text-[#0b1a45] sm:text-[36px]">Wishlist</h1>
      {items.length === 0 ? <p className="mt-4">Nothing saved yet.</p> : null}
      <div className="mt-6 space-y-3">
        {items.map((item) => (
          <div key={item.variantId} className="flex items-center justify-between rounded-2xl border border-border bg-card p-3">
            <Link href={`/p/${item.slug}`}><span className="text-base font-bold text-[#1b2238]">{item.title}</span><span className="ml-2 text-sm text-[var(--muted-foreground)]">{item.label} · {item.sellerName}</span></Link>
            <span>{inr(item.pricePaise)} · {item.available > 0 ? "in stock" : "sold out"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
