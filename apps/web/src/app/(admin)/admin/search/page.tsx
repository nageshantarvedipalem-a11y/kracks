"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";

interface Result {
  orders: { id: string; number: string; status: string; grandTotalPaise: number }[];
  products: { id: string; title: string; status: string }[];
  sellers: { id: string; businessName: string; status: string }[];
  customers: { id: string; name: string; email: string | null }[];
}

function SearchScreen() {
  const q = useSearchParams().get("q") || "";
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (q.trim().length < 2) return;
    api<Result>(`/admin/search?q=${encodeURIComponent(q)}`).then(setData).catch((caught) => setError(caught instanceof Error ? caught.message : "Search failed."));
  }, [q]);
  return (
    <div>
      <h1 className="text-2xl font-black">Search</h1>
      <p className="mt-1 text-sm text-[#6b6458]">Results for “{q}”.</p>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      {data ? (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <section className="rounded-3xl bg-white p-4 shadow-sm"><h2 className="font-black">Orders</h2>{data.orders.map((row) => <p key={row.id} className="mt-2 text-sm">{row.number} · {inr(row.grandTotalPaise)} · {row.status}</p>)}{data.orders.length === 0 ? <p className="mt-2 text-sm">None</p> : null}</section>
          <section className="rounded-3xl bg-white p-4 shadow-sm"><h2 className="font-black">Products</h2>{data.products.map((row) => <p key={row.id} className="mt-2 text-sm">{row.title} · {row.status}</p>)}{data.products.length === 0 ? <p className="mt-2 text-sm">None</p> : null}</section>
          <section className="rounded-3xl bg-white p-4 shadow-sm"><h2 className="font-black">Sellers</h2>{data.sellers.map((row) => <p key={row.id} className="mt-2 text-sm">{row.businessName} · {row.status}</p>)}{data.sellers.length === 0 ? <p className="mt-2 text-sm">None</p> : null}</section>
          <section className="rounded-3xl bg-white p-4 shadow-sm"><h2 className="font-black">Customers</h2>{data.customers.map((row) => <p key={row.id} className="mt-2 text-sm">{row.name} · {row.email || "No email"}</p>)}{data.customers.length === 0 ? <p className="mt-2 text-sm">None</p> : null}</section>
        </div>
      ) : null}
    </div>
  );
}

export default function AdminSearch() {
  return <Suspense><SearchScreen /></Suspense>;
}
