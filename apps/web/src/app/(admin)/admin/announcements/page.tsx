"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Row { id: string; title: string; body: string; published: boolean; updatedAt: string }

export default function AdminAnnouncements() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [published, setPublished] = useState(false);
  const [error, setError] = useState("");
  function load() { api<Row[]>("/admin/announcements").then(setRows).catch((caught) => setError(caught instanceof Error ? caught.message : "Announcements could not be loaded.")); }
  useEffect(load, []);
  async function save(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const next = await api<Row[]>("/admin/announcements", { method: "POST", body: JSON.stringify({ title, body, published }) });
      setRows(next);
      setTitle("");
      setBody("");
      setPublished(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The announcement could not be saved.");
    }
  }
  return (
    <div>
      <h1 className="text-2xl font-black">Announcements</h1>
      <form onSubmit={save} className="mt-4 max-w-lg rounded-3xl bg-white p-4 shadow-sm">
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Title" className="h-11 w-full rounded-xl border px-3" />
        <textarea value={body} onChange={(event) => setBody(event.target.value)} placeholder="Message" className="mt-2 min-h-24 w-full rounded-xl border px-3 py-2" />
        <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={published} onChange={(event) => setPublished(event.target.checked)} /> Publish</label>
        <button className="mt-3 rounded-full bg-[#FFC107] px-4 py-2 text-sm font-bold">Save</button>
      </form>
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      <div className="mt-4 space-y-2">
        {(rows || []).map((row) => (
          <article key={row.id} className="flex items-start justify-between gap-3 rounded-2xl bg-white p-4 text-sm shadow-sm">
            <div><p className="font-bold">{row.title}</p><p className="text-[#6b6458]">{row.body}</p><p className="text-xs">{row.published ? "Published" : "Draft"} · {new Date(row.updatedAt).toLocaleString("en-IN")}</p></div>
            <button type="button" className="text-sm font-bold" onClick={async () => setRows(await api<Row[]>(`/admin/announcements/${row.id}/delete`, { method: "POST", body: "{}" }))}>Delete</button>
          </article>
        ))}
      </div>
    </div>
  );
}
