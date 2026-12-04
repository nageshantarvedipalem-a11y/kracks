"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";

interface Seller {
  id: string;
  businessName: string;
  slug: string;
  status: string;
  gstin: string | null;
  pan: string | null;
  description: string;
  commissionRateBps: number | null;
  rejectionReason: string | null;
  documents: { id: string; kind: string; fileName: string }[];
  _count: { products: number };
}

function SellersScreen() {
  const preset = useSearchParams().get("status") || "";
  const [rows, setRows] = useState<Seller[] | null>(null);
  const [status, setStatus] = useState(preset);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Seller | null>(null);
  const [reason, setReason] = useState("");
  const [commission, setCommission] = useState("1000");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function load() {
    api<Seller[]>("/admin/sellers").then(setRows).catch((caught) => setError(caught instanceof Error ? caught.message : "Sellers could not be loaded."));
  }
  useEffect(load, []);
  useEffect(() => setStatus(preset), [preset]);
  const visible = useMemo(() => (rows || []).filter((row) => (!status || row.status === status) && row.businessName.toLowerCase().includes(query.trim().toLowerCase())), [rows, status, query]);

  async function act(path: "approve" | "reject" | "block") {
    if (!selected) return;
    if ((path === "reject" || path === "block") && reason.trim().length < 3) {
      setError("Add a reason before this decision.");
      return;
    }
    setError("");
    try {
      await api(`/admin/sellers/${selected.id}/${path}`, { method: "POST", body: JSON.stringify(path === "approve" ? { commissionRateBps: Number(commission) || 1000, reason } : { reason }) });
      setNotice("Seller updated.");
      setSelected(null);
      setReason("");
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The seller could not be updated.");
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-black">Sellers</h1>
      <p className="mt-1 max-w-2xl text-sm text-[#6b6458]">Sellers apply from the storefront. This desk approves, rejects, or suspends them. Bank account numbers stay encrypted and are not shown.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search sellers" className="h-11 flex-1 rounded-xl border border-[#ece7dc] px-3" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-xl border border-[#ece7dc] bg-white px-3">
          <option value="">All statuses</option>
          {["PENDING", "APPROVED", "REJECTED", "BLOCKED"].map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-[#067647]">{notice}</p> : null}
      <div className="mt-4 space-y-2">
        {visible.map((seller) => (
          <button type="button" key={seller.id} onClick={() => { setSelected(seller); setCommission(String(seller.commissionRateBps ?? 1000)); }} className="flex w-full min-w-0 items-center justify-between gap-3 rounded-3xl bg-white p-4 text-left shadow-sm hover:ring-2 hover:ring-[#FFC107]">
            <span className="min-w-0"><span className="block break-words font-black">{seller.businessName}</span><span className="mt-1 block break-words text-sm text-[#6b6458]">/{seller.slug} · {seller._count.products} products · {seller.documents.length} documents</span></span>
            <span className="shrink-0 rounded-full bg-[#fff7d6] px-3 py-1 text-xs font-bold">{seller.status}</span>
          </button>
        ))}
      </div>
      {selected ? (
        <div className="kracs-overlay fixed inset-0 z-50 grid place-items-end bg-black/30 p-4 sm:place-items-center" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-5">
            <h2 className="text-xl font-black">{selected.businessName}</h2>
            <p className="mt-2 text-sm leading-6 text-[#5c5344]">{selected.description || "No description yet."}</p>
            <p className="mt-2 text-sm">GSTIN {selected.gstin || "not added"} · PAN {selected.pan || "not added"}</p>
            <ul className="mt-2 text-sm">{selected.documents.map((doc) => <li key={doc.id}>{doc.kind}: {doc.fileName}</li>)}</ul>
            {selected.documents.length === 0 ? <p className="mt-2 text-sm text-[#b42318]">No verification documents are on file.</p> : null}
            <label className="mt-4 block text-sm font-semibold">Commission, basis points
              <input value={commission} onChange={(event) => setCommission(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-[#ece7dc] px-3" />
            </label>
            <label className="mt-3 block text-sm font-semibold">Decision reason
              <textarea value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 min-h-20 w-full rounded-xl border border-[#ece7dc] px-3 py-2" />
            </label>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="rounded-full bg-[#FFC107] px-4 py-2 text-sm font-bold" onClick={() => void act("approve")}>Approve</button>
              <button type="button" className="rounded-full border border-[#ece7dc] px-4 py-2 text-sm font-bold" onClick={() => void act("reject")}>Reject</button>
              <button type="button" className="rounded-full border border-[#ece7dc] px-4 py-2 text-sm font-bold" onClick={() => void act("block")}>Suspend</button>
              <button type="button" className="rounded-full px-4 py-2 text-sm" onClick={() => setSelected(null)}>Close</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function AdminSellers() {
  return <Suspense><SellersScreen /></Suspense>;
}
