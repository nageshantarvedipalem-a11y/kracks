"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Code { id: string; code: string; customer: { user: { name: string } } }
interface Referral { id: string; code: string; rewarded: boolean; createdAt: string; referred: { user: { name: string } } }

export default function AdminReferrals() {
  const [codes, setCodes] = useState<Code[] | null>(null);
  const [referrals, setReferrals] = useState<Referral[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([api<Code[]>("/admin/referral-codes"), api<Referral[]>("/admin/referrals")])
      .then(([codeRows, referralRows]) => { setCodes(codeRows); setReferrals(referralRows); })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Referrals could not be loaded."));
  }, []);
  return (
    <div>
      <h1 className="text-2xl font-black">Refer and earn</h1>
      <p className="mt-1 text-sm text-[#6b6458]">Codes and completed referrals come from recorded accounts. Welcome amounts are not shown unless they are already published in reward settings.</p>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      <h2 className="mt-5 font-black">Completed referrals</h2>
      <div className="mt-2 space-y-2">{(referrals || []).map((row) => <article key={row.id} className="rounded-2xl bg-white px-4 py-3 text-sm shadow-sm">{row.referred.user.name} used {row.code} · {row.rewarded ? "reward recorded" : "not rewarded yet"}</article>)}</div>
      {referrals && referrals.length === 0 ? <p className="mt-2 text-sm">No completed referrals.</p> : null}
      <h2 className="mt-5 font-black">Codes</h2>
      <div className="mt-2 space-y-2">{(codes || []).map((row) => <article key={row.id} className="rounded-2xl bg-white px-4 py-3 text-sm shadow-sm">{row.customer.user.name} · {row.code}</article>)}</div>
    </div>
  );
}
