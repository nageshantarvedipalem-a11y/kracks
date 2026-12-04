"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Ticket { id: string; subject: string; status: string; customer: { user: { name: string } } }

export default function AdminSupport() {
  const [rows, setRows] = useState<Ticket[] | null>(null);
  const [error, setError] = useState("");
  function load() { api<Ticket[]>("/admin/tickets").then(setRows).catch((caught) => setError(caught instanceof Error ? caught.message : "Tickets could not be loaded.")); }
  useEffect(load, []);
  return (
    <div>
      <h1 className="text-2xl font-black">Support tickets</h1>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      <div className="mt-4 space-y-2">
        {(rows || []).map((ticket) => (
          <article key={ticket.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white p-4 shadow-sm">
            <div><h2 className="font-bold">{ticket.subject}</h2><p className="text-sm text-[#6b6458]">{ticket.customer.user.name} · {ticket.status}</p></div>
            {ticket.status !== "CLOSED" ? <button type="button" className="rounded-full border border-[#ece7dc] px-3 py-2 text-sm font-bold" onClick={async () => { await api(`/admin/tickets/${ticket.id}/close`, { method: "POST", body: "{}" }); load(); }}>Close</button> : null}
          </article>
        ))}
        {rows && rows.length === 0 ? <p className="rounded-3xl bg-white p-4 text-sm">No tickets.</p> : null}
      </div>
    </div>
  );
}
