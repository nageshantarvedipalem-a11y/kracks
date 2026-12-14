"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";
import type { CartView } from "@kracs/types";

export default function CartPage() {
  const [cart, setCart] = useState<CartView | null>(null);
  const [error, setError] = useState("");
  const [coupon, setCoupon] = useState("");

  async function load() {
    try {
      setCart(await api<CartView>("/cart"));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Cart could not be loaded.");
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function change(id: string, quantity: number) {
    setCart(await api<CartView>(`/cart/items/${id}`, { method: "PATCH", body: JSON.stringify({ quantity }) }));
  }

  if (error) return <p>{error}</p>;
  if (!cart) return <p>Loading your cart…</p>;
  const empty = cart.groups.every((group) => group.items.length === 0);
  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_0.6fr]">
      <div>
        <h1 className="text-[30px] font-black text-[#0b1a45] sm:text-[36px]">Cart</h1>
        {empty ? <p className="mt-6">Your cart is empty. <Link href="/" className="underline">Continue browsing.</Link></p> : null}
        {cart.groups.map((group) => (
          <section key={group.sellerId} className="mt-8">
            <h2 className="text-sm uppercase tracking-[0.16em] text-[var(--muted-foreground)]">{group.sellerName}</h2>
            <div className="mt-3 space-y-4">
              {group.items.map((item) => (
                <article key={item.id} className="flex gap-4 rounded-2xl border border-border bg-card p-3">
                  {item.imageUrl ? <img src={item.imageUrl} alt="" className="h-24 w-20 rounded-xl object-cover" /> : null}
                  <div className="min-w-0 flex-1">
                    <Link href={`/p/${item.productSlug}`} className="text-base font-bold text-[#1b2238] transition-colors hover:text-[#b07800]">{item.title}</Link>
                    <p className="text-sm text-[var(--muted-foreground)]">{item.variantLabel}</p>
                    {item.issue ? <p className="text-sm text-danger">{item.issue}</p> : null}
                    <div className="mt-2 flex items-center gap-3">
                      <button type="button" onClick={() => change(item.id, Math.max(1, item.quantity - 1))}>−</button>
                      <span>{item.quantity}</span>
                      <button type="button" onClick={() => change(item.id, item.quantity + 1)}>+</button>
                      <button type="button" className="text-sm underline" onClick={async () => setCart(await api(`/cart/items/${item.id}/save`, { method: "POST" }))}>Save for later</button>
                      <button type="button" className="text-sm underline" onClick={async () => setCart(await api(`/cart/items/${item.id}`, { method: "DELETE" }))}>Remove</button>
                    </div>
                  </div>
                  <p>{inr(item.lineTotalPaise)}</p>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
      <aside className="h-fit rounded-[24px] border border-border bg-card p-5 shadow-brand">
        <h2 className="text-xl font-black text-[#0b1a45]">Summary</h2>
        <Row label="Items" value={inr(cart.subtotalPaise)} />
        <Row label="Discount" value={inr(cart.discountPaise)} />
        <Row label="Delivery" value={inr(cart.deliveryPaise)} />
        <Row label="GST included" value={inr(cart.taxPaise)} />
        <Row label="Total" value={inr(cart.grandTotalPaise)} />
        {cart.couponMessage ? <p className="mt-2 text-sm text-danger">{cart.couponMessage}</p> : null}
        <form className="mt-4 flex gap-2" onSubmit={async (event) => { event.preventDefault(); setCart(await api("/cart/coupon", { method: "POST", body: JSON.stringify({ code: coupon }) })); }}>
          <input value={coupon} onChange={(event) => setCoupon(event.target.value)} placeholder="WELCOME10" className="w-full rounded-full border border-border bg-background px-3 py-2 text-sm" />
          <Button type="submit" variant="ghost">Apply</Button>
        </form>
        <Link href="/checkout" className="mt-4 block rounded-full bg-primary px-5 py-3 text-center text-sm text-[var(--primary-foreground)]">Checkout</Link>
      </aside>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="mt-2 flex justify-between text-sm"><span>{label}</span><span>{value}</span></div>;
}
