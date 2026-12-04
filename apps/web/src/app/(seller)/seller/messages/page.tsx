"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Note { id: string; title: string; body: string; createdAt: string; readAt: string | null }

export default function MessagesPage() {
  const [rows, setRows] = useState<Note[] | null>(null);
  useEffect(() => { api<Note[]>("/notifications").then(setRows).catch(() => setRows([])); }, []);
  return (
    <div>
      <h1 className="text-2xl font-black">Messages</h1>
      <p className="mt-1 text-sm text-[#6b6458]">Marketplace notifications for this account. A separate customer-to-vendor inbox is not stored.</p>
      {(rows || []).map((row) => (
        <article key={row.id} className="mt-3 rounded-3xl bg-white p-4 shadow-sm">
          <p className="text-sm font-bold">{row.title}</p>
          <p className="mt-1 text-sm leading-6 text-[#3d3a33]">{row.body}</p>
          <p className="mt-1 text-xs text-[#8a8172]">{new Date(row.createdAt).toLocaleString("en-IN")}{row.readAt ? "" : " · Unread"}</p>
        </article>
      ))}
      {rows && rows.length === 0 ? <p className="mt-4 text-sm text-[#6b6458]">No notifications yet.</p> : null}
    </div>
  );
}
