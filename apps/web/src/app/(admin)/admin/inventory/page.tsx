"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";

interface Row { variantId: string; onHand: number; reserved: number; lowStockThreshold: number; variant: { label: string; sku: string; product: { title: string; seller: { businessName: string } } } }

function InventoryScreen() {
  const view = useSearchParams().get("view") || "";
  const [rows, setRows] = useState<Row[] | null>(null);
  const [selected, setSelected] = useState<Row | null>(null);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  function load() { api<Row[]>("/admin/inventory").then(setRows).catch((caught) => setError(caught instanceof Error ? caught.message : "Inventory could not be loaded.")); }
  useEffect(load, []);
  const visible = useMemo(() => (rows || []).filter((row) => view === "out" ? row.onHand === 0 : view === "low" ? row.onHand > 0 && row.onHand <= row.lowStockThreshold : true), [rows, view]);

  async function save() {
    if (!selected) return;
    setError("");
    try {
      await api(`/admin/inventory/${selected.variantId}/adjust`, { method: "POST", body: JSON.stringify({ delta: Number(delta), reason }) });
      setSelected(null);
      setDelta("");
      setReason("");
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Stock could not be changed.");
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-black">Inventory</h1>
      <p className="mt-1 text-sm text-[#6b6458]">Stock is kept per variant. A reason is stored with the person who changed it.</p>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      <div className="mt-4 overflow-x-auto rounded-3xl bg-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="text-xs uppercase text-[#8a8172]"><tr><th className="px-4 py-3">Product</th><th>Seller</th><th>On hand</th><th /></tr></thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.variantId} className="border-t border-[#f3efe4]">
                <td className="px-4 py-3 font-semibold">{row.variant.product.title}<br /><span className="font-normal text-[#6b6458]">{row.variant.label}</span></td>
                <td>{row.variant.product.seller.businessName}</td>
                <td className={row.onHand <= row.lowStockThreshold ? "font-bold text-[#b42318]" : ""}>{row.onHand}</td>
                <td><button type="button" className="rounded-full border border-[#ece7dc] px-3 py-1.5 font-bold" onClick={() => setSelected(row)}>Adjust</button> <History variantId={row.variantId} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected ? (
        <div className="kracs-overlay fixed inset-0 z-50 grid place-items-center bg-black/30 p-4">
          <form className="w-full max-w-md rounded-3xl bg-white p-5" onSubmit={(event) => { event.preventDefault(); void save(); }}>
            <h2 className="font-black">{selected.variant.product.title}</h2>
            <input value={delta} onChange={(event) => setDelta(event.target.value)} placeholder="Change, for example -2 or 5" className="mt-3 h-11 w-full rounded-xl border px-3" />
            <textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Reason" className="mt-3 min-h-20 w-full rounded-xl border px-3 py-2" />
            <div className="mt-3 flex gap-2"><button className="rounded-full bg-[#1a1a1a] px-4 py-2 text-sm font-bold text-white">Save</button><button type="button" onClick={() => setSelected(null)}>Cancel</button></div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

export default function AdminInventory() {
  return <Suspense><InventoryScreen /></Suspense>;
}

function History({ variantId }: { variantId: string }) {
  const [rows, setRows] = useState<{ id: string; onHandDelta: number; reason: string; createdAt: string }[] | null>(null);
  if (!rows) return <button type="button" className="text-sm font-bold" onClick={() => void api<{ id: string; onHandDelta: number; reason: string; createdAt: string }[]>(`/admin/inventory/${variantId}/history`).then(setRows)}>History</button>;
  return <span className="block text-xs text-[#6b6458]">{rows.length ? rows.slice(0, 3).map((row) => `${row.onHandDelta > 0 ? "+" : ""}${row.onHandDelta} ${row.reason}`).join(" · ") : "No stock changes yet."}</span>;
}
