"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";

interface Product {
  id: string;
  title: string;
  status: string;
  seller: { businessName: string };
  category: { name: string } | null;
  images: { url: string }[];
  variants: { pricePaise: number; mrpPaise: number }[];
}

function ProductsScreen() {
  const status = useSearchParams().get("status") || "";
  const [rows, setRows] = useState<Product[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  function load() {
    api<Product[]>("/admin/products").then(setRows).catch((caught) => setError(caught instanceof Error ? caught.message : "Products could not be loaded."));
  }
  useEffect(load, []);
  const visible = useMemo(() => (rows || []).filter((row) => (!status || row.status === status) && `${row.title} ${row.seller.businessName}`.toLowerCase().includes(query.trim().toLowerCase())), [rows, status, query]);

  async function moderate(id: string, next: "ACTIVE" | "ARCHIVED") {
    setError("");
    try {
      await api(`/admin/products/${id}/moderate`, { method: "POST", body: JSON.stringify({ status: next }) });
      setNotice(next === "ACTIVE" ? "Product is live." : "Product is hidden.");
      load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The product could not be updated.");
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-black">Products</h1>
      <p className="mt-1 max-w-2xl text-sm text-[#6b6458]">A new listing is created for an approved seller and stays pending until you approve it. Hiding a product archives it. Prices are stored in paise.</p>
      <ProductForm onCreated={() => { setNotice("Product submitted for review."); load(); }} onError={setError} />
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title or seller" className="mt-4 h-11 w-full max-w-md rounded-xl border border-[#ece7dc] px-3" />
      {error ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
      {notice ? <p className="mt-3 text-sm text-[#067647]">{notice}</p> : null}
      <div className="mt-4 grid gap-3">
        {visible.map((product) => (
          <article key={product.id} className="flex flex-wrap items-center gap-3 rounded-3xl bg-white p-4 shadow-sm">
            {product.images[0] ? <img src={product.images[0].url} alt="" className="h-16 w-16 rounded-2xl object-cover" /> : <div className="h-16 w-16 rounded-2xl bg-[#f3efe4]" />}
            <div className="min-w-0 flex-1">
              <h2 className="font-black">{product.title}</h2>
              <p className="text-sm text-[#6b6458]">{product.seller.businessName} · {product.category?.name || "No category"} · {product.status.replaceAll("_", " ")}{product.variants[0] ? ` · ${inr(product.variants[0].pricePaise)}` : ""}</p>
            </div>
            {product.status !== "ACTIVE" ? <button type="button" className="rounded-full bg-[#FFC107] px-3 py-2 text-sm font-bold" onClick={() => void moderate(product.id, "ACTIVE")}>Approve</button> : null}
            {product.status === "ACTIVE" ? <button type="button" className="rounded-full border border-[#ece7dc] px-3 py-2 text-sm font-bold" onClick={() => void moderate(product.id, "ARCHIVED")}>Hide</button> : null}
            <button type="button" className="rounded-full border border-[#ece7dc] px-3 py-2 text-sm font-bold" onClick={async () => { if (!window.confirm(`Archive ${product.title}?`)) return; await api(`/admin/products/${product.id}/delete`, { method: "POST", body: "{}" }); setNotice("Product archived."); load(); }}>Archive</button>
          </article>
        ))}
        {rows && visible.length === 0 ? <p className="rounded-3xl bg-white p-4 text-sm">No products match.</p> : null}
      </div>
    </div>
  );
}

function ProductForm({ onCreated, onError }: { onCreated: () => void; onError: (message: string) => void }) {
  const [open, setOpen] = useState(false);
  const [sellers, setSellers] = useState<{ id: string; businessName: string; status: string }[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [sellerId, setSellerId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [mrp, setMrp] = useState("");
  const [stock, setStock] = useState("0");
  useEffect(() => {
    if (!open) return;
    api<{ id: string; businessName: string; status: string }[]>("/admin/sellers").then((rows) => setSellers(rows.filter((row) => row.status === "APPROVED"))).catch(() => setSellers([]));
    api<{ id: string; name: string }[]>("/admin/categories").then(setCategories).catch(() => setCategories([]));
  }, [open]);
  if (!open) return <button type="button" className="mt-4 rounded-full bg-[#FFC107] px-4 py-2 text-sm font-bold" onClick={() => setOpen(true)}>Add product</button>;
  return (
    <form className="mt-4 grid gap-2 rounded-3xl bg-white p-4 shadow-sm md:grid-cols-2" onSubmit={async (event) => {
      event.preventDefault();
      try {
        await api("/admin/products", { method: "POST", body: JSON.stringify({ sellerId, categoryId, title, pricePaise: Math.round(Number(price) * 100), mrpPaise: Math.round(Number(mrp) * 100), stock: Number(stock) }) });
        setOpen(false);
        onCreated();
      } catch (caught) {
        onError(caught instanceof Error ? caught.message : "The product could not be created.");
      }
    }}>
      <select required value={sellerId} onChange={(event) => setSellerId(event.target.value)} className="h-11 rounded-xl border px-3"><option value="">Seller</option>{sellers.map((seller) => <option key={seller.id} value={seller.id}>{seller.businessName}</option>)}</select>
      <select required value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className="h-11 rounded-xl border px-3"><option value="">Category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
      <input required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Product name" className="h-11 rounded-xl border px-3 md:col-span-2" />
      <input required value={price} onChange={(event) => setPrice(event.target.value)} placeholder="Price in rupees" className="h-11 rounded-xl border px-3" />
      <input required value={mrp} onChange={(event) => setMrp(event.target.value)} placeholder="MRP in rupees" className="h-11 rounded-xl border px-3" />
      <input required value={stock} onChange={(event) => setStock(event.target.value)} placeholder="Stock" className="h-11 rounded-xl border px-3" />
      <button className="h-11 rounded-full bg-[#1a1a1a] text-sm font-bold text-white">Save for review</button>
    </form>
  );
}

export default function AdminProducts() {
  return <Suspense><ProductsScreen /></Suspense>;
}
