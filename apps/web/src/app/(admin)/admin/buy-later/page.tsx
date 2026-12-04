"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface BuyLater { providerConnected: boolean; checkoutAvailable: boolean; settings: Record<string, string | number>; applications: { id: string; status: string; customer: string; createdAt: string }[] }

export default function AdminBuyLater() {
  const [data, setData] = useState<BuyLater | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<BuyLater>("/admin/buy-later").then(setData).catch((caught) => setError(caught instanceof Error ? caught.message : "Buy Later could not be loaded.")); }, []);
  return (
    <div>
      <h1 className="text-2xl font-black">Buy later</h1>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      {data ? (
        <div className="mt-4 rounded-3xl bg-white p-5 text-sm leading-6 shadow-sm">
          <p>Provider connected: {data.providerConnected ? "yes" : "no"}. Checkout available: {data.checkoutAvailable ? "yes" : "no"}.</p>
          <p>Repayment schedules are not stored, because no credit provider is connected.</p>
          <h2 className="mt-4 font-black">Applications</h2>
          {data.applications.length === 0 ? <p>No applications.</p> : data.applications.map((row) => <p key={row.id}>{row.customer} · {row.status}</p>)}
        </div>
      ) : null}
    </div>
  );
}
