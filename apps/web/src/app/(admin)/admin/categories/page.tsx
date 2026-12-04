"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";

interface Category { id: string; name: string; slug: string; parentId: string | null; parent: { name: string } | null; imageUrl: string | null; _count: { products: number; children: number } }

function CategoriesScreen() {
  const view = useSearchParams().get("view");
  const focus = useSearchParams().get("focus");
  const [rows, setRows] = useState<Category[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<Category[]>("/admin/categories").then(setRows).catch((caught) => setError(caught instanceof Error ? caught.message : "Categories could not be loaded.")); }, []);
  const visible = (rows || []).filter((row) => view === "sub" ? Boolean(row.parentId) : !row.parentId || focus === row.id || view === "sub");
  const shown = view === "sub" ? (rows || []).filter((row) => row.parentId) : focus ? (rows || []).filter((row) => row.id === focus) : (rows || []).filter((row) => !row.parentId);
  return (
    <div>
      <h1 className="text-2xl font-black">{view === "sub" ? "Subcategories" : "Categories"}</h1>
      <p className="mt-1 text-sm text-[#6b6458]">Categories keep their parent relationship. A category with products or subcategories cannot be removed. Display order and an on/off flag are not stored.</p>
      <CategoryForm onDone={() => api<Category[]>("/admin/categories").then(setRows)} onError={setError} />
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {(focus || view === "sub" ? shown : visible).map((row) => (
          <article key={row.id} className="rounded-3xl bg-white p-4 shadow-sm">
            <h2 className="font-black">{row.name}</h2>
            <p className="text-sm text-[#6b6458]">{row.parent ? `Inside ${row.parent.name}` : "Main category"} · {row._count.products} products · {row._count.children} subcategories</p>
            <button type="button" className="mt-2 text-sm font-bold" onClick={async () => { try { await api(`/admin/categories/${row.id}/delete`, { method: "POST", body: "{}" }); setRows(await api<Category[]>("/admin/categories")); } catch (caught) { setError(caught instanceof Error ? caught.message : "The category could not be removed."); } }}>Remove</button>
          </article>
        ))}
        {rows && shown.length === 0 ? <p className="rounded-3xl bg-white p-4 text-sm">No categories in this view.</p> : null}
      </div>
    </div>
  );
}

export default function AdminCategories() {
  return <Suspense><CategoriesScreen /></Suspense>;
}

function CategoryForm({ onDone, onError }: { onDone: () => void; onError: (message: string) => void }) {
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [parents, setParents] = useState<{ id: string; name: string; parentId: string | null }[]>([]);
  useEffect(() => { api<{ id: string; name: string; parentId: string | null }[]>("/admin/categories").then((rows) => setParents(rows.filter((row) => !row.parentId))).catch(() => setParents([])); }, []);
  return (
    <form className="mt-4 flex flex-wrap gap-2" onSubmit={async (event) => {
      event.preventDefault();
      try {
        await api("/admin/categories", { method: "POST", body: JSON.stringify({ name, parentId: parentId || undefined }) });
        setName("");
        onDone();
      } catch (caught) {
        onError(caught instanceof Error ? caught.message : "The category could not be created.");
      }
    }}>
      <input required value={name} onChange={(event) => setName(event.target.value)} placeholder="Category name" className="h-11 rounded-xl border px-3" />
      <select value={parentId} onChange={(event) => setParentId(event.target.value)} className="h-11 rounded-xl border bg-white px-3"><option value="">Main category</option>{parents.map((row) => <option key={row.id} value={row.id}>Inside {row.name}</option>)}</select>
      <button className="h-11 rounded-full bg-[#FFC107] px-4 text-sm font-bold">Add category</button>
    </form>
  );
}
