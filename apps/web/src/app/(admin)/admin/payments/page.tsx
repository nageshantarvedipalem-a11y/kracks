"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";

interface Payment { id: string; status: string; amountPaise: number; method: string; order: { number: string } }
interface Me { user: { roles: string[]; permissions: string[] } }

export default function AdminPayments() {
  const [rows, setRows] = useState<Payment[] | null>(null);
  const [canPay, setCanPay] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    api<Payment[]>("/admin/payments").then(setRows).catch((caught) => setError(caught instanceof Error ? caught.message : "Payments could not be loaded."));
    api<Me>("/auth/me").then((me) => setCanPay(me.user.roles.includes("SUPER_ADMIN") || me.user.permissions.includes("payouts.manage"))).catch(() => setCanPay(false));
  }, []);
  return (
    <div>
      <h1 className="text-2xl font-black">Payments and payouts</h1>
      <p className="mt-1 max-w-xl text-sm text-[#6b6458]">Gateway secrets and bank account numbers are not shown. Running a payout batch is limited to the payouts permission.</p>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-[#067647]">{notice}</p> : null}
      {canPay ? <button type="button" className="mt-4 rounded-full bg-[#1a1a1a] px-4 py-2 text-sm font-bold text-white" onClick={async () => {
        if (!window.confirm("Create payout records for available seller earnings?")) return;
        try {
          const payouts = await api<{ id: string }[]>("/admin/payouts/run", { method: "POST", body: "{}" });
          setNotice(`${payouts.length} payout record${payouts.length === 1 ? "" : "s"} created.`);
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : "Payouts could not be run.");
        }
      }}>Run payout batch</button> : <p className="mt-4 text-sm">Your account can view payments. Creating payouts needs the payouts permission.</p>}
      <div className="mt-4 space-y-2">
        {(rows || []).map((row) => <article key={row.id} className="rounded-2xl bg-white px-4 py-3 text-sm shadow-sm">{row.order.number} · {inr(row.amountPaise)} · {row.method} · {row.status}</article>)}
      </div>
    </div>
  );
}
