"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BadgeCheck, ChevronLeft, ChevronRight, Headset, IndianRupee, Truck } from "lucide-react";

const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=80`;

type TextSlide = { kind: "text"; kicker: string; title: string; tail: string; body: [string, string]; href: string; image: string };
/** Client artwork with its own text baked in: shown whole, never cropped. */
type ArtSlide = { kind: "art"; title: string; alt: string; href: string; image: string };

const slides: (TextSlide | ArtSlide)[] = [
  {
    kind: "art",
    title: "Happy Kitchen",
    alt: "KRACS, Kitchen Hacks • Life Hacks: If the Kitchen is Happy, the Home is Happy.",
    href: "/deals",
    image: "/brand/banner-happy-kitchen.jpg",
  },
  {
    kind: "text",
    kicker: "Smart",
    title: "Kitchen",
    tail: "Solutions",
    body: ["Make Your Kitchen Easier,", "Organized & Smarter"],
    href: "/c/kitchen-organizers",
    image: photo("photo-1556911220-bff31c812dba"),
  },
  {
    kind: "text",
    kicker: "Clever",
    title: "Cooking",
    tail: "Tools",
    body: ["Everyday tools that save", "time at the stove"],
    href: "/c/cooking-tools",
    image: photo("photo-1590794056226-79ef3a8147e1"),
  },
  {
    kind: "text",
    kicker: "Everyday",
    title: "Life Hacks",
    tail: "For Home",
    body: ["Sink, cleaning and home essentials", "that save time every day"],
    href: "/c/home-essentials",
    image: photo("photo-1595515106969-1ce29566ff1c"),
  },
];

const perks = [
  { icon: Truck, label: ["Fast", "Delivery"] },
  { icon: BadgeCheck, label: ["Quality", "Products"] },
  { icon: IndianRupee, label: ["Best", "Prices"] },
  { icon: Headset, label: ["Customer", "Support"] },
];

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
      {slides.map((slide, i) =>
        slide.kind === "art" ? (
          <div
            key={slide.title}
            aria-hidden={i !== index}
            className={`min-h-[430px] overflow-hidden transition-opacity duration-700 ${i === index ? "relative opacity-100" : "pointer-events-none absolute inset-0 opacity-0"}`}
          >
            {/* Blurred copy fills the sides, so the artwork itself is never cropped. */}
            <img src={slide.image} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />
            <div className="absolute inset-0 bg-[#0b1a45]/40" />
            <Link
              href={slide.href}
              tabIndex={i === index ? 0 : -1}
              className="relative z-10 flex min-h-[430px] items-center justify-center px-4 py-6 sm:px-16"
            >
              <img
                src={slide.image}
                alt={slide.alt}
                className="max-h-[400px] w-full max-w-[600px] rounded-2xl object-contain shadow-[0_20px_60px_-15px_rgba(0,0,0,0.7)]"
              />
            </Link>
          </div>
        ) : (
        <div
          key={slide.title}
          aria-hidden={i !== index}
          className={`grid min-h-[430px] transition-opacity duration-700 lg:grid-cols-[1fr_1.05fr] ${i === index ? "relative opacity-100" : "pointer-events-none absolute inset-0 opacity-0"}`}
        >
          {/* Photo side: fades into the navy panel on the left. */}
          <div className="absolute inset-0 lg:left-[30%]">
            <img src={slide.image} alt="" className="h-full w-full object-cover" />
            <div className="absolute inset-0" style={{ background: "linear-gradient(90deg, #0b1a45 0%, rgba(11,26,69,0.85) 22%, rgba(11,26,69,0.35) 55%, rgba(11,26,69,0) 80%)" }} />
          </div>

          <div className="relative z-10 flex flex-col justify-center gap-6 px-6 py-10 sm:px-16 lg:col-span-2 lg:flex-row lg:items-center lg:justify-start lg:gap-10 lg:px-20">
            <div className="hidden shrink-0 sm:block">
              {/* Client mascot logo, transparent background; its tagline is part of the artwork. */}
              <img
                src="/brand/kracs-mascot-logo.png"
                alt="KRACS, Kitchen Hacks • Life Hacks"
                width={560}
                height={375}
                className="h-auto w-[220px] drop-shadow-[0_0_30px_rgba(255,190,40,0.35)] xl:w-[250px]"
              />
            </div>
            <div>
              <h2 className="text-[40px] font-black uppercase leading-[0.95] tracking-tight sm:text-[56px]">
                <span className="block">{slide.kicker}</span>
                <span className="block bg-gradient-to-b from-[#ffe27a] via-[#ffc928] to-[#e39a00] bg-clip-text text-transparent">{slide.title}</span>
                <span className="block">{slide.tail}</span>
              </h2>
              <p className="mt-4 text-xl leading-snug text-white/90">
                {slide.body[0]}
                <br />
                {slide.body[1]}
              </p>
              <Link
                href={slide.href}
                tabIndex={i === index ? 0 : -1}
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-[#ffd23f] to-[#f5a800] px-8 py-3 text-lg font-extrabold text-[#0b1a45] shadow-[0_10px_30px_-8px_rgba(245,168,0,0.8)] transition-transform hover:-translate-y-0.5"
              >
                Shop Now <ChevronRight size={20} strokeWidth={3} />
              </Link>
            </div>
          </div>
        </div>
        ),
      )}

      <ul className="relative z-10 mx-auto -mt-2 flex max-w-[1280px] flex-wrap gap-x-8 gap-y-3 px-6 pb-10 sm:px-14 lg:px-16">
        {perks.map((perk) => (
          <li key={perk.label[0]} className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-b from-[#ffd23f] to-[#e39a00] text-[#0b1a45]">
              <perk.icon size={22} strokeWidth={2.4} />
            </span>
            <span className="text-[15px] leading-tight">
              {perk.label[0]}
              <br />
              {perk.label[1]}
            </span>
          </li>
        ))}
      </ul>

      <button type="button" aria-label="Previous slide" onClick={() => go(-1)} className="absolute left-4 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-[#030a23]/70 sm:grid text-white hover:bg-[#030a23]">
        <ChevronLeft size={22} />
      </button>
      <button type="button" aria-label="Next slide" onClick={() => go(1)} className="absolute right-4 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-[#030a23]/70 sm:grid text-white hover:bg-[#030a23]">
        <ChevronRight size={22} />
      </button>
      <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 gap-2">
        {slides.map((slide, i) => (
          <button
            key={slide.title}
            type="button"
            aria-label={`Show slide ${i + 1}`}
            aria-current={i === index}
            onClick={() => setIndex(i)}
            className={`h-3 rounded-full transition-all ${i === index ? "w-3 bg-[#ffc928]" : "w-3 bg-white/70"}`}
          />
        ))}
      </div>
    </section>
  );
}
