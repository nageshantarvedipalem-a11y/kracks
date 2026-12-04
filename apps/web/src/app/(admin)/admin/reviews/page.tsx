"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Review { id: string; rating: number; body: string; createdAt: string; customer: { user: { name: string } } }

export default function AdminReviews() {
  const [rows, setRows] = useState<Review[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<Review[]>("/admin/reviews").then(setRows).catch((caught) => setError(caught instanceof Error ? caught.message : "Reviews could not be loaded.")); }, []);
  return (
    <div>
      <h1 className="text-2xl font-black">Product reviews</h1>
      <p className="mt-1 text-sm text-[#6b6458]">Only reviews customers have submitted are listed.</p>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      <div className="mt-4 space-y-2">
        {(rows || []).map((row) => (
          <article key={row.id} className="rounded-3xl bg-white p-4 shadow-sm">
            <p className="font-bold">{row.customer.user.name} · {row.rating} / 5</p>
            <p className="mt-1 text-sm text-[#5c5344]">{row.body}</p>
          </article>
        ))}
        {rows && rows.length === 0 ? <p className="rounded-3xl bg-white p-4 text-sm">No reviews have been submitted.</p> : null}
      </div>
    </div>
  );
}
