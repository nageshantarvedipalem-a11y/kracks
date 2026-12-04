"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Coupon { id: string; code: string; type: string; value: number; active: boolean; startsAt: string; endsAt: string }

export default function OffersPage() {
  const [rows, setRows] = useState<Coupon[] | null>(null);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ code: "", type: "PERCENT", value: "", startsAt: "", endsAt: "" });
  function load() { api<Coupon[]>("/seller/coupons").then(setRows).catch((caught) => setMessage(caught instanceof Error ? caught.message : "Offers could not be loaded.")); }
  useEffect(load, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    try {
      await api("/seller/coupons", { method: "POST", body: JSON.stringify({ code: form.code, type: form.type, value: form.type === "PERCENT" ? Number(form.value) : Math.round(Number(form.value) * 100), startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString() }) });
      setForm({ code: "", type: "PERCENT", value: "", startsAt: "", endsAt: "" });
      load();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "The offer was not saved.");
    }
  }

  return (
    <div className="min-w-0">
      <h1 className="text-2xl font-black">Pricing and offers</h1>
      <p className="mt-1 text-sm text-[#6b6458]">Coupons created here apply only to your products. Product prices are edited from the catalogue.</p>
      <form onSubmit={onSubmit} className="mt-4 grid gap-2 rounded-3xl bg-white p-4 shadow-sm sm:grid-cols-2">
        <input required placeholder="Offer code" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} className="h-11 rounded-xl border border-[#ece7dc] px-3" />
        <select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })} className="h-11 rounded-xl border border-[#ece7dc] bg-white px-3">
          <option value="PERCENT">Percent</option>
          <option value="FLAT">Flat rupees</option>
        </select>
        <input required placeholder={form.type === "PERCENT" ? "Percent" : "Rupees"} value={form.value} onChange={(event) => setForm({ ...form, value: event.target.value })} className="h-11 rounded-xl border border-[#ece7dc] px-3" />
        <input required type="date" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} className="h-11 rounded-xl border border-[#ece7dc] px-3" aria-label="Start" />
        <input required type="date" value={form.endsAt} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} className="h-11 rounded-xl border border-[#ece7dc] px-3" aria-label="End" />
        <button type="submit" className="h-11 rounded-xl bg-[#FFC107] text-sm font-bold">Create offer</button>
      </form>
      {message ? <p className="mt-3 text-sm text-[#b42318]">{message}</p> : null}
      <ul className="mt-4 space-y-2">
        {(rows || []).map((row) => <li key={row.id} className="rounded-2xl bg-white px-4 py-3 text-sm shadow-sm">{row.code} · {row.type === "PERCENT" ? `${row.value}%` : `₹${row.value / 100}`} · {row.active ? "Active" : "Off"}</li>)}
      </ul>
      {rows && rows.length === 0 ? <p className="mt-4 text-sm text-[#6b6458]">No offers for this store yet.</p> : null}
    </div>
  );
}
