"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Review { id: string; rating: number; body: string; createdAt: string; orderItem: { title: string } }

export default function ReviewsPage() {
  const [rows, setRows] = useState<Review[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<Review[]>("/seller/reviews").then(setRows).catch((caught) => setError(caught instanceof Error ? caught.message : "Reviews could not be loaded.")); }, []);
  return (
    <div>
      <h1 className="text-2xl font-black">Reviews</h1>
      <p className="mt-1 text-sm text-[#6b6458]">These are reviews of your products. Replies are not stored, so this desk does not pretend a reply was sent.</p>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      {(rows || []).map((row) => (
        <article key={row.id} className="mt-3 rounded-3xl bg-white p-4 shadow-sm">
          <p className="text-sm font-bold">{row.orderItem.title} · {row.rating} / 5</p>
          <p className="mt-1 text-sm leading-6 text-[#3d3a33]">{row.body}</p>
        </article>
      ))}
      {rows && rows.length === 0 ? <p className="mt-4 text-sm text-[#6b6458]">No reviews yet. The store rating stays blank until a customer reviews one of your delivered items.</p> : null}
    </div>
  );
}
