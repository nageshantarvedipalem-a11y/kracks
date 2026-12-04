"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { BadgeCheck, BadgePercent, LayoutGrid, Minus, Plus, ShieldCheck, Truck } from "lucide-react";
import { ProductGallery } from "@/components/shop/product-gallery";
import { addToCart, buyNow } from "@/lib/shopping";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";

interface Variant {
  id: string;
  sku: string;
  label: string;
  pricePaise: number;
  mrpPaise: number;
  available: number;
}

interface Review {
  id: string;
  rating: number;
  body: string;
  author: string;
  createdAt: string;
}

export interface ProductDetail {
  title: string;
  slug: string;
  description: string;
  brand: string | null;
  seller: { name: string; slug: string };
  category: { name: string; slug: string };
  images: Array<{ url: string; alt?: string }>;
  rating: number | null;
  reviewCount: number;
  variants: Variant[];
  reviews: Review[];
  similar: Array<{ id: string; title: string; slug: string; imageUrl: string | null; pricePaise: number; mrpPaise: number; sellerName: string; inStock: boolean; variantId?: string | null }>;
}

export function ProductBuyer({ product }: { product: ProductDetail }) {
  const [variant, setVariant] = useState(product.variants[0]);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const off = variant && variant.mrpPaise > variant.pricePaise ? Math.round((1 - variant.pricePaise / variant.mrpPaise) * 100) : 0;
  const soldOut = !variant || variant.available < 1;
  const maxQty = Math.min(10, variant?.available ?? 1);

  function choose(next: Variant) {
    if (next.available < 1) return;
    setVariant(next);
    setQuantity(1);
    setNote("");
  }

  async function add() {
    if (!variant || soldOut) return;
    setPending(true);
    setNote("");
    try {
      const added = await addToCart(variant.id, quantity);
      if (added) setNote("Added to your cart.");
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Could not add this item.");
    } finally {
      setPending(false);
    }
  }

  async function buy() {
    if (!variant || soldOut) return;
    setPending(true);
    setNote("");
    try {
      await buyNow(variant.id, quantity);
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Could not start checkout.");
      setPending(false);
    }
  }

  const specs = [
    product.brand ? ["Brand", product.brand] : null,
    ["Seller", product.seller.name],
    variant ? ["Variant", variant.label] : null,
    variant ? ["SKU", variant.sku] : null,
    ["Category", product.category.name],
  ].filter((row): row is [string, string] => Boolean(row));

  return (
    <div className="-mx-4 -mt-8 bg-white px-4 pb-28 pt-6 lg:pb-10">
      <div className="mx-auto grid max-w-[1180px] gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
        <ProductGallery images={product.images} title={product.title} variantId={variant?.id} />
        <div className="lg:border-l lg:border-[#f2f2f2] lg:pl-10">
          <nav aria-label="Breadcrumb" className="text-xs text-[#888]">
            <Link href="/" className="hover:text-[#1a1a1a]">Home</Link>
            <span> / </span>
            <Link href={`/c/${product.category.slug}`} className="hover:text-[#1a1a1a]">{product.category.name}</Link>
            <span> / </span>
            <span className="text-[#333]">{product.title}</span>
          </nav>
          <h1 className="mt-3 text-2xl font-black leading-tight text-[#1a1a1a] sm:text-3xl">{product.title}</h1>
          <p className="mt-2 text-sm text-[#666]">
            {product.brand ? `${product.brand} · ` : ""}
            {variant?.label}
            {variant ? ` · ${variant.sku}` : ""}
          </p>
          <p className="mt-1 text-sm">
            <Link href={`/search?q=${encodeURIComponent(product.seller.name)}`} className="font-semibold text-[#1a1a1a] underline-offset-2 hover:underline">{product.seller.name}</Link>
            <span className="text-[#1aa34a]"> · Verified seller</span>
            <span className={soldOut ? "text-[#b42318]" : "text-[#1a1a1a]"}>{soldOut ? " · Out of stock" : ` · ${variant.available} available`}</span>
          </p>
          {product.reviewCount > 0 && product.rating != null ? (
            <p className="mt-2 text-sm font-semibold">{product.rating.toFixed(1)} from {product.reviewCount} review{product.reviewCount === 1 ? "" : "s"}</p>
          ) : (
            <p className="mt-2 text-sm text-[#888]">No reviews yet</p>
          )}

          {variant ? (
            <div className="mt-5 flex flex-wrap items-end gap-3">
              <p className="text-3xl font-black">{inr(variant.pricePaise)}</p>
              {off > 0 ? <p className="text-sm text-[#9a9a9a] line-through">{inr(variant.mrpPaise)}</p> : null}
              {off > 0 ? <p className="rounded-md bg-[#e7f8ee] px-2 py-1 text-xs font-bold text-[#137333]">{off}% OFF</p> : null}
            </div>
          ) : null}
          <p className="mt-1 text-xs text-[#888]">Inclusive of GST.</p>

          {product.variants.length > 1 ? (
            <div className="mt-5">
              <p className="text-sm font-bold">Choose</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {product.variants.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={item.available < 1}
                    onClick={() => choose(item)}
                    className={`rounded-full border px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${variant?.id === item.id ? "border-[#f6b423] bg-[#fff6d4]" : "border-[#eee] bg-white"}`}
                  >
                    {item.label}
                    {item.available < 1 ? " · sold out" : ""}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-5 flex items-center gap-3">
            <div className="inline-flex items-center rounded-full border border-[#eee]">
              <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))} className="grid h-11 w-11 place-items-center disabled:opacity-40">
                <Minus size={16} />
              </button>
              <span className="w-8 text-center text-sm font-bold">{quantity}</span>
              <button type="button" aria-label="Increase quantity" disabled={quantity >= maxQty} onClick={() => setQuantity((value) => Math.min(maxQty, value + 1))} className="grid h-11 w-11 place-items-center disabled:opacity-40">
                <Plus size={16} />
              </button>
            </div>
            <button type="button" disabled={soldOut || pending} onClick={add} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-[#f6b423] px-5 text-sm font-bold text-[#1a1a1a] transition hover:bg-[#ffb300] active:scale-[0.98] disabled:opacity-50">
              {pending ? "Please wait…" : "Add to cart"}
            </button>
          </div>
          <button type="button" disabled={soldOut || pending} onClick={buy} className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[#ead9a4] bg-white text-sm font-bold transition hover:bg-[#fffaf0] active:scale-[0.98] disabled:opacity-50">
            Buy now
          </button>
          {note ? <p className="kracs-pop mt-3 text-sm" role="status">{note}</p> : null}

          <DeliveryCheck />
          <WhyShop />
        </div>
      </div>

      <div className="mx-auto mt-10 grid max-w-[1180px] gap-4">
        <Section title="Product description">
          <p className="max-w-3xl text-sm leading-7 text-[#444]">{product.description}</p>
        </Section>
        <Section title="Product specifications">
          <dl className="grid gap-2 sm:grid-cols-2">
            {specs.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-b border-[#f4f4f4] py-2 text-sm">
                <dt className="text-[#888]">{label}</dt>
                <dd className="font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </Section>
        <Section title="Seller">
          <p className="text-sm font-bold">{product.seller.name}</p>
          <p className="mt-1 text-sm text-[#137333]">Verified seller. Products on KRACS are listed by approved sellers.</p>
          <Link href={`/search?q=${encodeURIComponent(product.seller.name)}`} className="mt-3 inline-flex text-sm font-bold text-[#8a6500]">View seller products →</Link>
        </Section>
        <Section title="Reviews">
          {product.reviews.length === 0 ? <p className="text-sm text-[#888]">Verified reviews appear after delivery.</p> : (
            <div className="space-y-3">
              {product.rating != null ? <p className="text-sm font-bold">{product.rating.toFixed(1)} average · {product.reviewCount} review{product.reviewCount === 1 ? "" : "s"}</p> : null}
              {product.reviews.map((review) => (
                <article key={review.id} className="rounded-2xl bg-[#fafafa] p-4">
                  <p className="text-sm font-bold">{review.author} · {review.rating}/5</p>
                  <p className="mt-1 text-sm leading-6">{review.body}</p>
                  <p className="mt-1 text-xs text-[#888]">{new Date(review.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>
                </article>
              ))}
            </div>
          )}
        </Section>
        {product.similar.length ? (
          <section>
            <h2 className="text-xl font-black">Related products</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {product.similar.map((item) => (
                <Related key={item.id} product={item} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#f0f0f0] bg-white p-3 lg:hidden">
        <div className="mx-auto flex max-w-[1180px] items-center gap-3">
          <div>
            <p className="text-lg font-black">{variant ? inr(variant.pricePaise) : ""}</p>
            {off > 0 && variant ? <p className="text-xs text-[#137333]">{off}% OFF</p> : null}
          </div>
          <button type="button" disabled={soldOut || pending} onClick={add} className="ml-auto inline-flex min-h-11 items-center rounded-full bg-[#f6b423] px-5 text-sm font-bold disabled:opacity-50">
            Add to cart
          </button>
        </div>
      </div>
    </div>
  );
}

function DeliveryCheck() {
  const [pin, setPin] = useState("");
  const [result, setResult] = useState("");
  const [ok, setOk] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);

  async function check() {
    if (!/^\d{6}$/.test(pin)) {
      setOk(false);
      setResult("Enter a 6 digit Indian pincode.");
      return;
    }
    setPending(true);
    try {
      const data = await api<{ serviceable: boolean; chargePaise: number | null; freeAbovePaise: number | null; codAllowed: boolean; message: string }>(`/delivery?pincode=${pin}`);
      setOk(data.serviceable);
      const charge = data.chargePaise != null ? ` Delivery charge ${inr(data.chargePaise)}${data.freeAbovePaise ? `, free above ${inr(data.freeAbovePaise)}` : ""}.` : "";
      const cod = data.serviceable ? (data.codAllowed ? " Cash on delivery is available." : " Cash on delivery is not available.") : "";
      setResult(`${data.message}${charge}${cod}`);
    } catch (error) {
      setOk(false);
      setResult(error instanceof Error ? error.message : "Delivery could not be checked.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mt-8">
      <h2 className="flex items-center gap-2 text-base font-black"><Truck size={16} className="text-[#e0a100]" /> Delivery information</h2>
      <p className="mt-1 text-sm text-[#666]">Check whether this pincode is in the published delivery rules.</p>
      <div className="mt-3 flex gap-2">
        <input inputMode="numeric" maxLength={6} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Pincode" className="h-11 w-36 rounded-full border border-[#eee] px-4 text-sm outline-none focus:border-[#f6b423]" />
        <button type="button" onClick={check} disabled={pending} className="h-11 rounded-full bg-[#1a1a1a] px-4 text-sm font-bold text-white disabled:opacity-50">{pending ? "Checking…" : "Check"}</button>
      </div>
      {result ? <p className={`mt-2 text-sm ${ok ? "text-[#137333]" : "text-[#b42318]"}`}>{result}</p> : null}
    </section>
  );
}

function WhyShop() {
  const items = [
    [BadgeCheck, "Trusted sellers", "Products are listed by sellers KRACS has approved."],
    [BadgePercent, "Best prices and offers", "Discounts shown here come from the product’s selling price and MRP."],
    [LayoutGrid, "Wide assortment", "Shop across the categories sellers have published."],
    [ShieldCheck, "Secure shopping", "Cart, wishlist and checkout stay on your signed-in account."],
  ] as const;
  return (
    <section className="mt-8">
      <h2 className="text-base font-black">Why shop from KRACS?</h2>
      <div className="mt-3 space-y-3">
        {items.map(([Icon, title, body]) => (
          <div key={title} className="flex gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#fff6d4] text-[#8a6500]"><Icon size={18} /></span>
            <div>
              <p className="text-sm font-bold">{title}</p>
              <p className="text-sm leading-5 text-[#666]">{body}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className="rounded-2xl border border-[#f2f2f2] p-4 open:bg-white">
      <summary className="cursor-pointer text-lg font-black">{title}</summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

function Related({ product }: { product: ProductDetail["similar"][number] }) {
  const off = product.mrpPaise > product.pricePaise ? Math.round((1 - product.pricePaise / product.mrpPaise) * 100) : 0;
  const [note, setNote] = useState("");
  return (
    <article className="rounded-2xl border border-[#f2f2f2] p-3">
      <Link href={`/p/${product.slug}`} className="block">
        <div className="grid aspect-square place-items-center rounded-xl bg-[#fafafa]">
          {product.imageUrl ? <img src={product.imageUrl} alt="" className="h-full w-full object-contain p-2" /> : null}
        </div>
        <h3 className="mt-2 line-clamp-2 text-sm font-bold">{product.title}</h3>
      </Link>
      <p className="mt-1 text-sm font-black">{inr(product.pricePaise)} {off > 0 ? <span className="text-xs font-semibold text-[#9a9a9a] line-through">{inr(product.mrpPaise)}</span> : null}</p>
      {off > 0 ? <p className="text-xs font-bold text-[#137333]">{off}% OFF</p> : null}
      <button
        type="button"
        disabled={!product.variantId || !product.inStock}
        onClick={async () => {
          if (!product.variantId) return;
          try {
            const added = await addToCart(product.variantId, 1);
            if (added) setNote("Added");
          } catch (error) {
            setNote(error instanceof Error ? error.message : "Could not add");
          }
        }}
        className="mt-2 h-9 w-full rounded-full bg-[#f6b423] text-xs font-bold disabled:opacity-40"
      >
        Add to cart
      </button>
      {note ? <p className="kracs-pop mt-1 text-[11px]">{note}</p> : null}
    </article>
  );
}
