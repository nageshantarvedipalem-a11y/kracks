"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";

interface Product { id: string; title: string; status: string; rejectionReason?: string | null; variants: Array<{ pricePaise: number; inventory: { onHand: number; reserved: number } | null }> }

function ProductsScreen() {
  const status = useSearchParams().get("status") || "";
  const [rows, setRows] = useState<Product[] | null>(null);
  useEffect(() => { api<Product[]>("/seller/products").then(setRows); }, []);
  const visible = (rows || []).filter((row) => !status || row.status === status);
  if (!rows) return <p>Loading catalogue…</p>;
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Products</h1>
        <Link href="/seller/products/new" className="rounded-full bg-[#FFC107] px-4 py-2 text-sm font-bold">Add product</Link>
      </div>
      <p className="mt-1 text-sm text-[#6b6458]">New products are submitted for KRACS approval. They are not live until an admin approves them.</p>
      {visible.length === 0 ? <p className="mt-4 text-sm">No products in this view.</p> : null}
      <div className="mt-4 space-y-2">
        {visible.map((row) => (
          <div key={row.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-3xl bg-white px-4 py-3 text-sm shadow-sm">
            <span className="min-w-0 break-words font-semibold">{row.title}</span>
            <span className="text-[#5c5344]">{row.status.replaceAll("_", " ")} · {inr(row.variants[0]?.pricePaise || 0)} · stock {(row.variants[0]?.inventory?.onHand || 0) - (row.variants[0]?.inventory?.reserved || 0)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function SellerProducts() {
  return <Suspense><ProductsScreen /></Suspense>;
}
