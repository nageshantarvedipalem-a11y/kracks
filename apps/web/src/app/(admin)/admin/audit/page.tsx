"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Entry { id: string; action: string; entity: string; createdAt: string; actor: { name: string } | null }

export default function AdminAudit() {
  const [rows, setRows] = useState<Entry[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<Entry[]>("/admin/audit").then(setRows).catch((caught) => setError(caught instanceof Error ? caught.message : "The audit log could not be loaded.")); }, []);
  return (
    <div>
      <h1 className="text-2xl font-black">Audit log</h1>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      <div className="mt-4 space-y-2">{(rows || []).map((row) => <article key={row.id} className="rounded-2xl bg-white px-4 py-3 text-sm shadow-sm"><span className="font-bold">{row.action}</span> · {row.actor?.name || "System"} · {new Date(row.createdAt).toLocaleString("en-IN")}</article>)}</div>
    </div>
  );
}
