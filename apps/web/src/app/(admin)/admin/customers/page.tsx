"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Customer { id: string; user: { name: string; email: string | null; phone: string | null; status: string }; _count: { orders: number } }

export default function AdminCustomers() {
  const [rows, setRows] = useState<Customer[] | null>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Customer | null>(null);
  const [detail, setDetail] = useState<{ orders: { id: string; number: string; status: string; grandTotalPaise: number }[] } | null>(null);
  const [error, setError] = useState("");
  function load() { api<Customer[]>("/admin/customers").then(setRows).catch((caught) => setError(caught instanceof Error ? caught.message : "Customers could not be loaded.")); }
  useEffect(load, []);
  const visible = (rows || []).filter((row) => `${row.user.name} ${row.user.email || ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div>
      <h1 className="text-2xl font-black">Customers</h1>
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or email" className="mt-4 h-11 w-full max-w-md rounded-xl border border-[#ece7dc] px-3" />
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      <div className="mt-4 space-y-2">
        {visible.map((row) => (
          <button type="button" key={row.id} onClick={async () => { setSelected(row); setDetail(null); setDetail(await api(`/admin/customers/${row.id}`)); }} className="flex w-full items-center justify-between rounded-3xl bg-white p-4 text-left shadow-sm">
            <span className="font-bold">{row.user.name}<span className="mt-1 block text-sm font-normal text-[#6b6458]">{row._count.orders} orders · {row.user.status}</span></span>
          </button>
        ))}
      </div>
      {selected ? (
        <div className="kracs-overlay fixed inset-0 z-50 grid place-items-center bg-black/30 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-5">
            <h2 className="text-xl font-black">{selected.user.name}</h2>
            <p className="mt-2 text-sm">{selected.user.email || "No email"} · {selected.user.phone || "No phone"}</p>
            <p className="mt-1 text-sm text-[#6b6458]">{selected._count.orders} orders · {selected.user.status}</p>
            <ul className="mt-3 max-h-48 space-y-1 overflow-auto text-sm">{(detail?.orders || []).map((order) => <li key={order.id}>{order.number} · {order.status} · ₹{Math.round(order.grandTotalPaise / 100)}</li>)}</ul>
            {!detail ? <p className="mt-3 text-sm">Loading orders…</p> : null}
            {selected.user.status !== "BLOCKED" ? <button type="button" className="mt-4 rounded-full border border-[#ece7dc] px-4 py-2 text-sm font-bold" onClick={async () => { await api(`/admin/customers/${selected.id}/block`, { method: "POST", body: "{}" }); setSelected(null); load(); }}>Block account</button> : null}
            <button type="button" className="ml-2 mt-4 text-sm" onClick={() => setSelected(null)}>Close</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
