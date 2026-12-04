"use client";

import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

export default function NewProductPage() {
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ title: "", description: "", categoryId: "", label: "Default", sku: "", price: "", mrp: "", stock: "5", imageUrl: "" });

  useEffect(() => { api<Array<{ id: string; name: string }>>("/categories").then(setCategories).catch(() => setCategories([])); }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    try {
      await api("/seller/products", {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          categoryId: form.categoryId || categories[0]?.id,
          imageUrl: form.imageUrl || undefined,
          variants: [{ label: form.label, sku: form.sku, pricePaise: Math.round(Number(form.price) * 100), mrpPaise: Math.round(Number(form.mrp || form.price) * 100), stock: Number(form.stock) }],
        }),
      });
      setMessage("Submitted for approval. It stays off the shop until KRACS approves it.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Could not publish.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="max-w-lg space-y-3">
      <h1 className="font-display text-4xl">New product</h1>
      <input required placeholder="Title" className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
      <textarea required placeholder="Description" className="h-28 w-full rounded-2xl border border-border bg-card px-3 py-2" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
      <select className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}>
        <option value="">Category</option>
        {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
      </select>
      <input required placeholder="SKU" className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} />
      <input placeholder="Variant label" className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={form.label} onChange={(event) => setForm({ ...form, label: event.target.value })} />
      <input required placeholder="Price in rupees" className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
      <input placeholder="MRP in rupees" className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={form.mrp} onChange={(event) => setForm({ ...form, mrp: event.target.value })} />
      <input placeholder="Stock" className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={form.stock} onChange={(event) => setForm({ ...form, stock: event.target.value })} />
      <input placeholder="Image URL" className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={form.imageUrl} onChange={(event) => setForm({ ...form, imageUrl: event.target.value })} />
      <Button type="submit">Publish</Button>
      {message ? <p className="text-sm">{message}</p> : null}
    </form>
  );
}
