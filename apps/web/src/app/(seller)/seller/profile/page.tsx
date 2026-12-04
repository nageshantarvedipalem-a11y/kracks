"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Profile {
  businessName: string;
  description: string;
  status: string;
  gstin: string | null;
  pan: string | null;
  commissionRateBps: number | null;
  bank: { accountName: string; ifsc: string; accountNumber: string } | null;
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [description, setDescription] = useState("");
  const [bank, setBank] = useState({ accountName: "", accountNumber: "", ifsc: "" });
  const [message, setMessage] = useState("");
  useEffect(() => { api<Profile>("/seller/profile").then((data) => { setProfile(data); setDescription(data.description); }).catch((caught) => setMessage(caught instanceof Error ? caught.message : "Profile could not be loaded.")); }, []);

  async function saveDescription(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    try { setProfile(await api("/seller/profile", { method: "POST", body: JSON.stringify({ description }) })); setMessage("Store description saved."); }
    catch (caught) { setMessage(caught instanceof Error ? caught.message : "Could not save."); }
  }

  async function saveBank(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    try { setProfile(await api("/seller/bank", { method: "POST", body: JSON.stringify(bank) })); setBank({ accountName: "", accountNumber: "", ifsc: "" }); setMessage("Bank details saved. The account number is stored encrypted and shown masked."); }
    catch (caught) { setMessage(caught instanceof Error ? caught.message : "Could not save the bank account."); }
  }

  if (!profile && !message) return <p>Loading profile…</p>;
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <form onSubmit={saveDescription} className="rounded-3xl bg-white p-4 shadow-sm">
        <h1 className="text-2xl font-black">{profile?.businessName}</h1>
        <p className="mt-1 text-sm text-[#6b6458]">{profile?.status}{profile?.commissionRateBps != null ? ` · ${(profile.commissionRateBps / 100).toFixed(1)}% commission` : ""}</p>
        <p className="mt-2 text-sm">GSTIN {profile?.gstin || "not added"} · PAN {profile?.pan || "not added"}</p>
        <p className="mt-2 text-xs leading-5 text-[#8a8172]">A store logo is not stored. Shipping zones are not a separate setting; each order uses the customer’s delivery address.</p>
        <label className="mt-4 block text-sm font-semibold">Store description
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 min-h-28 w-full rounded-xl border border-[#ece7dc] px-3 py-2" />
        </label>
        <button type="submit" className="mt-3 rounded-full bg-[#FFC107] px-4 py-2 text-sm font-bold">Save description</button>
      </form>
      <form onSubmit={saveBank} className="rounded-3xl bg-white p-4 shadow-sm">
        <h2 className="font-black">Bank account</h2>
        {profile?.bank ? <p className="mt-2 text-sm">{profile.bank.accountName} · {profile.bank.accountNumber} · {profile.bank.ifsc}</p> : <p className="mt-2 text-sm text-[#6b6458]">No bank account on file.</p>}
        <input required placeholder="Account name" value={bank.accountName} onChange={(event) => setBank({ ...bank, accountName: event.target.value })} className="mt-3 h-11 w-full rounded-xl border border-[#ece7dc] px-3" />
        <input required placeholder="Account number" value={bank.accountNumber} onChange={(event) => setBank({ ...bank, accountNumber: event.target.value })} className="mt-2 h-11 w-full rounded-xl border border-[#ece7dc] px-3" />
        <input required placeholder="IFSC" value={bank.ifsc} onChange={(event) => setBank({ ...bank, ifsc: event.target.value })} className="mt-2 h-11 w-full rounded-xl border border-[#ece7dc] px-3" />
        <button type="submit" className="mt-3 rounded-full bg-[#FFC107] px-4 py-2 text-sm font-bold">Save bank details</button>
      </form>
      {message ? <p className="text-sm lg:col-span-2">{message}</p> : null}
    </div>
  );
}
