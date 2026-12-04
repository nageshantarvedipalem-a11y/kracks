"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Coupon { id: string; code: string; type: string; value: number; startsAt: string; endsAt: string; perUserLimit: number; usageLimit: number | null; active: boolean }

export default function AdminCoupons() {
  const [rows, setRows] = useState<Coupon[] | null>(null);
  const [code, setCode] = useState("");
  const [type, setType] = useState<"PERCENT" | "FLAT">("PERCENT");
  const [value, setValue] = useState("10");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  function load() { api<Coupon[]>("/admin/coupons").then(setRows).catch((caught) => setError(caught instanceof Error ? caught.message : "Offers could not be loaded.")); }
  useEffect(load, []);

  async function create(event: FormEvent) {
    event.preventDefault();
    const now = new Date();
    const end = new Date(now.getTime() + 14 * 86400000);
    setError("");
    try {
      await api("/admin/coupons", { method: "POST", body: JSON.stringify({ code, type, value: Number(value), minOrderPaise: 0, perUserLimit: 1, startsAt: now.toISOString(), endsAt: end.toISOString() }) });
      setNotice("Offer created. It follows the existing checkout coupon rules.");
      setCode("");
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The offer could not be created.");
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-black">Deals and offers</h1>
      <p className="mt-1 max-w-xl text-sm text-[#6b6458]">A percent coupon uses a whole-number percent. A flat coupon uses paise. Flash-sale windows beyond these coupon dates are not a separate record.</p>
      <form onSubmit={create} className="mt-4 grid gap-2 rounded-3xl bg-white p-4 shadow-sm sm:grid-cols-4">
        <input required value={code} onChange={(event) => setCode(event.target.value)} placeholder="Code" className="h-11 rounded-xl border px-3" />
        <select value={type} onChange={(event) => setType(event.target.value as "PERCENT" | "FLAT")} className="h-11 rounded-xl border px-3"><option value="PERCENT">Percent</option><option value="FLAT">Flat paise</option></select>
        <input required value={value} onChange={(event) => setValue(event.target.value)} placeholder="Value" className="h-11 rounded-xl border px-3" />
        <button className="h-11 rounded-full bg-[#FFC107] text-sm font-bold">Create offer</button>
      </form>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-[#067647]">{notice}</p> : null}
      <div className="mt-4 space-y-2">
        {(rows || []).map((row) => (
          <article key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 text-sm shadow-sm">
            <span><span className="font-black">{row.code}</span> · {row.type} {row.value} · until {new Date(row.endsAt).toLocaleDateString("en-IN")} · {row.active ? "active" : "off"}</span>
            <button type="button" className="font-bold" onClick={async () => { await api(`/admin/coupons/${row.id}/active`, { method: "POST", body: JSON.stringify({ active: !row.active }) }); load(); }}>{row.active ? "Turn off" : "Turn on"}</button>
          </article>
        ))}
        {rows && rows.length === 0 ? <p className="rounded-2xl bg-white p-4 text-sm">No coupons yet.</p> : null}
      </div>
    </div>
  );
}
