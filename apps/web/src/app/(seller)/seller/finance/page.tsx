"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { inr, titleCase } from "@/lib/format";

interface Finance {
  earnings: Array<{ id: string; amountPaise: number; status: string }>;
  payouts: Array<{ id: string; amountPaise: number; status: string; reference: string | null }>;
}

export default function FinancePage() {
  const [data, setData] = useState<Finance | null>(null);
  useEffect(() => { api<Finance>("/seller/finance").then(setData); }, []);
  if (!data) return <p>Loading finance…</p>;
  return (
    <div>
      <h1 className="text-2xl font-black">Earnings and payouts</h1>
      <p className="mt-1 text-sm text-[#6b6458]">Net figures are this store’s earnings after the recorded commission. You cannot mark a payout complete from here.</p>
      <h2 className="mt-6 text-lg font-black">Earnings</h2>
      {data.earnings.length === 0 ? <p className="mt-2 text-sm">Earnings appear after delivery, then become payable when the return window closes.</p> : null}
      {data.earnings.map((row) => <p key={row.id} className="mt-2 text-sm">{inr(row.amountPaise)} · {titleCase(row.status)}</p>)}
      <h2 className="mt-6 font-display text-2xl">Payouts</h2>
      {data.payouts.length === 0 ? <p className="mt-2 text-sm">No payouts yet.</p> : null}
      {data.payouts.map((row) => <p key={row.id} className="mt-2 text-sm">{inr(row.amountPaise)} · {titleCase(row.status)} {row.reference || ""}</p>)}
    </div>
  );
}
