"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BadgeCheck, ChevronLeft, ChevronRight, Headset, IndianRupee, Truck } from "lucide-react";

/** Client artwork with its own text baked in (gallery PDF): shown whole, never cropped. */
type ArtSlide = { kind: "art"; key: string; alt: string; href: string; image: string };
type BrandSlide = { kind: "brand"; key: string };

const slides: (BrandSlide | ArtSlide)[] = [
  { kind: "brand", key: "smart-kitchen" },
  {
    kind: "art",
    key: "happy-kitchen",
    alt: "KRACS, Kitchen Hacks • Life Hacks: If the Kitchen is Happy, the Home is Happy.",
    href: "/deals",
    image: "/brand/banner-happy-kitchen.jpg",
  },
  {
    kind: "art",
    key: "mascot",
    alt: "KRACS mascot in the gold KRACS cart with a vegetable chopper and colander. Kitchen Hacks • Life Hacks.",
    href: "/c/food-choppers",
    image: "/brand/banner-mascot.jpg",
  },
  {
    kind: "art",
    key: "store",
    alt: "The KRACS store sign: a gold KRACS shopping cart on a navy wall.",
    href: "/c/kitchen-organizers",
    image: "/brand/banner-store-sign.jpg",
  },
];

const perks = [
  { icon: Truck, label: ["Fast", "Delivery"] },
  { icon: BadgeCheck, label: ["Quality", "Products"] },
  { icon: IndianRupee, label: ["Best", "Prices"] },
  { icon: Headset, label: ["Customer", "Support"] },
];

function BrandPanel({ active }: { active: boolean }) {
  return (
    <div className="relative min-h-[430px] overflow-hidden">
      {/* Kitchen products photo on the right, fading into navy on the left (as in the client's design). */}
      <div className="absolute inset-y-0 right-0 w-full lg:w-[62%]">
        <img src="/brand/hero-kitchen-products.jpg" alt="" className="h-full w-full object-cover object-left" />
        <div
          className="absolute inset-0 hidden lg:block"
          style={{ background: "linear-gradient(90deg, #0b1a45 0%, rgba(11,26,69,0.7) 22%, rgba(11,26,69,0) 48%)" }}
        />
        <div className="absolute inset-0 bg-[#0b1a45]/80 lg:hidden" />
      </div>

      <div className="relative z-10 grid items-center gap-6 px-6 py-8 sm:px-16 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-6 lg:py-6 lg:pl-16 lg:pr-[40%]">
        {/* Left: logo, tagline, perks, call to action. */}
        <div className="flex flex-col items-center text-center">
          <img
            src="/brand/kracs-cart-logo.png"
            alt="KRACS"
            width={560}
            height={369}
            className="h-auto w-[220px] drop-shadow-[0_0_40px_rgba(255,190,40,0.35)] sm:w-[300px] lg:w-[320px] xl:w-[400px] 2xl:w-[440px]"
          />
          <p className="mt-2 flex items-center gap-3 whitespace-nowrap text-lg font-extrabold sm:text-2xl xl:text-[28px]">
            <span className="h-[2px] w-6 bg-[#ffc928] sm:w-9" />
            Kitchen Hacks <span className="text-[#ffc928]">•</span> Life Hacks
            <span className="h-[2px] w-6 bg-[#ffc928] sm:w-9" />
          </p>
          <ul className="mt-5 hidden flex-wrap justify-center gap-x-5 gap-y-3 sm:flex xl:flex-nowrap">
            {perks.map((perk) => (
              <li key={perk.label[0]} className="flex shrink-0 items-center gap-2 text-left">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-b from-[#ffd23f] to-[#e39a00] text-[#0b1a45]">
                  <perk.icon size={20} strokeWidth={2.4} />
                </span>
                <span className="text-[13px] leading-tight text-white/95">
                  {perk.label[0]}
                  <br />
                  {perk.label[1]}
                </span>
              </li>
            ))}
          </ul>
          <Link
            href="/c/kitchen-organizers"
            tabIndex={active ? 0 : -1}
            className="mt-6 hidden items-center gap-2 rounded-full bg-gradient-to-b from-[#ffd23f] to-[#f5a800] px-10 py-3 text-lg font-extrabold text-[#0b1a45] shadow-[0_10px_30px_-8px_rgba(245,168,0,0.8)] transition-transform hover:-translate-y-0.5 lg:inline-flex"
          >
            Shop Now <ChevronRight size={20} strokeWidth={3} />
          </Link>
        </div>

        {/* Middle: headline over the photo's fade. */}
        <div className="text-center lg:text-left">
          <h2 className="text-[40px] font-black uppercase leading-[0.95] tracking-tight sm:text-[52px] lg:text-[46px] xl:text-[56px]">
            <span className="block">Smart</span>
            <span className="block bg-gradient-to-b from-[#ffe27a] via-[#ffc928] to-[#e39a00] bg-clip-text text-transparent">Kitchen</span>
            <span className="block">Solutions</span>
          </h2>
          <p className="mt-4 text-lg leading-snug text-white/90 sm:text-xl">
            Make Your Kitchen Easier
            <br />
            Organized &amp; Smarter
          </p>
          <Link
            href="/c/kitchen-organizers"
            tabIndex={active ? 0 : -1}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-[#ffd23f] to-[#f5a800] px-8 py-3 text-lg font-extrabold text-[#0b1a45] shadow-[0_10px_30px_-8px_rgba(245,168,0,0.8)] lg:hidden"
          >
            Shop Now <ChevronRight size={20} strokeWidth={3} />
          </Link>
        </div>
      </div>
    </div>
  );
}

function ArtPanel({ slide, active }: { slide: ArtSlide; active: boolean }) {
  return (
    <div className="relative min-h-[430px] overflow-hidden">
      {/* Blurred copy fills the sides, so the artwork itself is never cropped. */}
      <img src={slide.image} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />
      <div className="absolute inset-0 bg-[#0b1a45]/40" />
      <Link href={slide.href} tabIndex={active ? 0 : -1} className="relative z-10 flex min-h-[430px] items-center justify-center px-4 py-6 sm:px-16">
        <img
          src={slide.image}
          alt={slide.alt}
          className="max-h-[390px] w-auto max-w-full rounded-2xl object-contain shadow-[0_20px_60px_-15px_rgba(0,0,0,0.7)]"
        />
      </Link>
    </div>
  );
}

export function HeroBanner() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % slides.length), 6000);
    return () => window.clearInterval(timer);
  }, [paused]);

  const go = (step: number) => setIndex((value) => (value + step + slides.length) % slides.length);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative overflow-hidden bg-[#0b1a45] text-white"
    >
      {slides.map((slide, i) => (
        <div
          key={slide.key}
          aria-hidden={i !== index}
          aria-roledescription="slide"
          className={`transition-opacity duration-700 ${i === index ? "relative opacity-100" : "pointer-events-none absolute inset-0 opacity-0"}`}
        >
          {slide.kind === "brand" ? <BrandPanel active={i === index} /> : <ArtPanel slide={slide} active={i === index} />}
        </div>
      ))}

      <button type="button" aria-label="Previous slide" onClick={() => go(-1)} className="absolute left-4 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-[#030a23]/70 text-white hover:bg-[#030a23] sm:grid">
        <ChevronLeft size={22} />
      </button>
      <button type="button" aria-label="Next slide" onClick={() => go(1)} className="absolute right-4 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-[#030a23]/70 text-white hover:bg-[#030a23] sm:grid">
        <ChevronRight size={22} />
      </button>
      <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 gap-2">
        {slides.map((slide, i) => (
          <button
            key={slide.key}
            type="button"
            aria-label={`Show slide ${i + 1}`}
            aria-current={i === index}
            onClick={() => setIndex(i)}
            className={`h-3 w-3 rounded-full transition-colors ${i === index ? "bg-[#ffc928]" : "bg-white/70"}`}
          />
        ))}
      </div>
    </section>
  );
}
