"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BookOpen,
  CookingPot,
  Dumbbell,
  Headphones,
  LayoutGrid,
  Puzzle,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Store,
  Zap,
} from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { DealCard } from "@/components/shop/deal-card";
import { HomeHeroCarousel } from "@/components/shop/home-hero-carousel";
import { api } from "@/lib/api";

interface Product {
  id: string;
  title: string;
  slug: string;
  imageUrl: string | null;
  pricePaise: number;
  mrpPaise: number;
  variantId: string | null;
  sellerName: string;
  sellerSlug: string;
  inStock: boolean;
}

interface HomePayload {
  categories: Array<{ id: string; name: string; slug: string }>;
  fresh: Product[];
  popular: Product[];
}

const iconRow = [
  { name: "Groceries", href: "/c/pantry", icon: ShoppingBasket, bg: "bg-[#fff4d6]" },
  { name: "Mobiles", href: "/search?q=mobile", icon: Smartphone, bg: "bg-[#e7f3ff]" },
  { name: "Electronics", href: "/search?q=electronics", icon: Headphones, bg: "bg-[#f3e8ff]" },
  { name: "Fashion", href: "/c/textiles", icon: Shirt, bg: "bg-[#ffe8d8]" },
  { name: "Home & Kitchen", href: "/c/home", icon: CookingPot, bg: "bg-[#fff6cc]" },
  { name: "Beauty & Personal Care", href: "/search?q=beauty", icon: Sparkles, bg: "bg-[#ffe4f1]" },
  { name: "Sports & Fitness", href: "/search?q=fitness", icon: Dumbbell, bg: "bg-[#e7f0ff]" },
  { name: "Books & Stationery", href: "/search?q=books", icon: BookOpen, bg: "bg-[#e7f8ef]" },
  { name: "Toys & Games", href: "/search?q=toys", icon: Puzzle, bg: "bg-[#ffe9e4]" },
  { name: "More", href: "/search", icon: LayoutGrid, bg: "bg-[#f2f2f2]" },
];

export default function HomePage() {
  const [data, setData] = useState<HomePayload | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<HomePayload>("/home")
      .then(setData)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "The shop is unavailable."));
  }, []);

  const products = data ? [...data.fresh, ...data.popular.filter((item) => !data!.fresh.some((fresh) => fresh.id === item.id))] : [];
  const deals = products.slice(0, 6);
  const recommended = products.slice(0, 6);
  const sellers = uniqueSellers(products);
  const heroShots = products.slice(0, 4);

  return (
    <div className="market bg-[#f6f7fb]">
      <div className="mx-auto max-w-[1180px] space-y-8 px-4 py-5">
        {error ? <p className="rounded-2xl bg-white p-4 text-sm">{error}</p> : null}

        <HomeHeroCarousel
          shots={heroShots.map((product) => ({ id: product.id, imageUrl: product.imageUrl, title: product.title }))}
          maxOff={products.reduce((highest, product) => {
            if (product.mrpPaise <= product.pricePaise) return highest;
            return Math.max(highest, Math.round((1 - product.pricePaise / product.mrpPaise) * 100));
          }, 0)}
        />

        <Reveal>
        <section className="grid grid-cols-5 gap-3 sm:grid-cols-10">
          {iconRow.map((item) => (
            <Link key={item.name} href={item.href} className="kracs-icon flex flex-col items-center gap-2 text-center">
              <span className={`grid h-14 w-14 place-items-center rounded-2xl ${item.bg} text-[#222] shadow-sm`}>
                <item.icon size={22} />
              </span>
              <span className="text-[11px] font-medium leading-tight text-[#333]">{item.name}</span>
            </Link>
          ))}
        </section>
        </Reveal>

        <Reveal>
        <section className="grid gap-4 lg:grid-cols-3">
          <Promo
            href="/c/pantry"
            kicker="Pantry"
            title="Spice Route"
            body="Coffee, chilli and pepper"
            className="bg-[#e7f8ee]"
            image="https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=80"
          />
          <Promo
            href="/c/textiles"
            kicker="Textiles"
            title="Loom & Clay"
            body="Sarees, stoles and print"
            className="bg-[#ffe1ea]"
            image="https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80"
          />
          <Promo
            href="/c/home"
            kicker="Home"
            title="For the table"
            body="Bowls, diyas and cloth"
            className="bg-[#efe7ff]"
            image="https://images.unsplash.com/photo-1610701596007-11502861dcfa?auto=format&fit=crop&w=800&q=80"
          />
        </section>
        </Reveal>

        <Reveal>
        <section id="deals">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <Zap size={18} className="text-[#F5B400]" /> Daily Deals
            </h2>
            <Link href="/deals" className="text-sm font-semibold text-[#666]">View All →</Link>
          </div>
          {deals.length === 0 ? <p className="text-sm text-[#777]">Deals will show up once sellers publish products.</p> : null}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {deals.map((product) => (
              <DealCard key={product.id} product={{ ...product, variantId: product.variantId || undefined }} />
            ))}
          </div>
        </section>
        </Reveal>

        <Reveal>
        <section id="sellers">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <Store size={18} className="text-[#F5B400]" /> Top Sellers on KRACS
            </h2>
            <Link href="/search" className="text-sm font-semibold text-[#666]">View All Sellers →</Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {sellers.map((seller) => (
              <Link key={seller.sellerSlug} href={`/search?q=${encodeURIComponent(seller.sellerName)}`} className="kracs-card flex items-center gap-3 rounded-2xl border border-[#f0f0f0] bg-white p-3">
                <span className="grid h-11 w-11 place-items-center overflow-hidden rounded-full bg-[#fff4cc] text-sm font-black">
                  {seller.imageUrl ? <img src={seller.imageUrl} alt="" className="h-full w-full object-cover" /> : seller.sellerName.slice(0, 1)}
                </span>
                <span>
                  <span className="block text-sm font-bold">{seller.sellerName}</span>
                  <span className="block text-[11px] text-[#888]">Multi-vendor store</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
        </Reveal>

        <Reveal>
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <Sparkles size={18} className="text-[#F5B400]" /> Recommended for You
            </h2>
            <Link href="/search" className="text-sm font-semibold text-[#666]">View More →</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {recommended.map((product) => (
              <DealCard key={`rec-${product.id}`} product={{ ...product, variantId: product.variantId || undefined }} />
            ))}
          </div>
        </section>
        </Reveal>
      </div>
    </div>
  );
}

function Promo({ href, kicker, title, body, className, image }: { href: string; kicker: string; title: string; body: string; className: string; image: string }) {
  return (
    <Link href={href} className={`kracs-card relative flex min-h-[150px] overflow-hidden rounded-3xl ${className}`}>
      <div className="z-10 p-5">
        <p className="text-sm font-semibold">{kicker}</p>
        <p className="text-2xl font-black leading-tight">{title}</p>
        {body ? <p className="text-sm font-medium">{body}</p> : null}
        <span className="mt-4 inline-flex rounded-full bg-[#1a1a1a] px-3 py-1.5 text-xs font-semibold text-white">Shop Now →</span>
      </div>
      <img src={image} alt="" className="kracs-zoom absolute bottom-0 right-0 h-full w-1/2 object-cover" />
    </Link>
  );
}

function uniqueSellers(products: Product[]) {
  const seen = new Set<string>();
  const sellers: Product[] = [];
  for (const product of products) {
    if (seen.has(product.sellerSlug)) continue;
    seen.add(product.sellerSlug);
    sellers.push(product);
  }
  return sellers;
}
