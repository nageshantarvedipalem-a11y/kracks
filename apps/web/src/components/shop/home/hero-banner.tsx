"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BadgeCheck, ChevronLeft, ChevronRight, Headset, IndianRupee, Truck } from "lucide-react";

/**
 * Every slide uses the client's homepage design: KRACS mascot logo, perks and Shop Now on the left,
 * a three-line headline in the middle, a kitchen photo on the right fading into navy.
 */
type Slide = {
  key: string;
  kicker: string;
  title: string;
  tail: string;
  body: [string, string];
  href: string;
  image: string;
  /** CSS object-position for the photo, to keep its subject in view. */
  focus?: string;
};

const slides: Slide[] = [
  {
    key: "smart-kitchen",
    kicker: "Smart",
    title: "Kitchen",
    tail: "Solutions",
    body: ["Make Your Kitchen Easier", "Organized & Smarter"],
    href: "/c/kitchen-organizers",
    image: "/brand/hero-kitchen-products.jpg",
    focus: "left center",
  },
  {
    key: "happy-kitchen",
    kicker: "Happy",
    title: "Kitchen",
    tail: "Happy Home",
    body: ["If the Kitchen is Happy,", "the Home is Happy."],
    href: "/deals",
    image: "/brand/hero-happy-kitchen.jpg",
    focus: "center 40%",
  },
  {
    key: "cooking-tools",
    kicker: "Clever",
    title: "Cooking",
    tail: "Tools",
    body: ["Cookware and tools that save", "time at the stove"],
    href: "/c/cooking-tools",
    image: "/brand/hero-cooking-tools.jpg",
    focus: "center",
  },
  {
    key: "storage",
    kicker: "Storage",
    title: "Made",
    tail: "Simple",
    body: ["Containers, racks and shelves", "for a clutter-free kitchen"],
    href: "/c/storage-solutions",
    image: "/brand/hero-storage.jpg",
    focus: "center",
  },
];

const perks = [
  { icon: Truck, label: ["Fast", "Delivery"] },
  { icon: BadgeCheck, label: ["Quality", "Products"] },
  { icon: IndianRupee, label: ["Best", "Prices"] },
  { icon: Headset, label: ["Customer", "Support"] },
];

function SlidePanel({ slide, active }: { slide: Slide; active: boolean }) {
  return (
    <div className="relative min-h-[430px] overflow-hidden">
      {/* Kitchen photo on the right, fading into navy on the left. */}
      <div className="absolute inset-y-0 right-0 w-full overflow-hidden lg:w-[62%]">
        <img src={slide.image} alt="" className="kx-photo h-full w-full object-cover" style={{ objectPosition: slide.focus ?? "center" }} />
        <div
          className="absolute inset-0 hidden lg:block"
          style={{ background: "linear-gradient(90deg, #0b1a45 0%, rgba(11,26,69,0.7) 22%, rgba(11,26,69,0) 48%)" }}
        />
        <div className="absolute inset-0 bg-[#0b1a45]/80 lg:hidden" />
      </div>

      <div className="relative z-10 grid items-center gap-6 px-6 py-8 sm:px-16 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-6 lg:py-6 lg:pl-16 lg:pr-[40%]">
        {/* Left: mascot logo (tagline is part of the artwork), perks, call to action. */}
        <div className="flex flex-col items-center text-center">
          <img
            src="/brand/kracs-mascot-logo.png"
            alt="KRACS, Kitchen Hacks • Life Hacks"
            width={560}
            height={375}
            className="kx-logo h-auto w-[240px] drop-shadow-[0_0_40px_rgba(255,190,40,0.3)] sm:w-[320px] lg:w-[330px] xl:w-[420px] 2xl:w-[460px]"
          />
          <ul className="mt-4 hidden flex-wrap justify-center gap-x-5 gap-y-3 sm:flex xl:flex-nowrap">
            {perks.map((perk) => (
              <li key={perk.label[0]} className="kx-perk flex shrink-0 items-center gap-2 text-left" style={{ "--i": perks.indexOf(perk) } as React.CSSProperties}>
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
            href={slide.href}
            tabIndex={active ? 0 : -1}
            className="kx-cta mt-5 hidden items-center gap-2 rounded-full bg-gradient-to-b from-[#ffd23f] to-[#f5a800] px-10 py-3 text-lg font-extrabold text-[#0b1a45] shadow-[0_10px_30px_-8px_rgba(245,168,0,0.8)] transition-transform hover:-translate-y-0.5 lg:inline-flex"
          >
            Shop Now <ChevronRight size={20} strokeWidth={3} />
          </Link>
        </div>

        {/* Middle: headline over the photo's fade. */}
        <div className="text-center lg:text-left">
          <h2 className="text-[40px] font-black uppercase leading-[0.95] tracking-tight sm:text-[52px] lg:text-[46px] xl:text-[56px]">
            <span className="kx-line block">{slide.kicker}</span>
            <span className="kx-line block" style={{ "--i": 1 } as React.CSSProperties}>
              <span className="kx-headline-gold bg-gradient-to-b from-[#ffe27a] via-[#ffc928] to-[#e39a00] bg-clip-text text-transparent">{slide.title}</span>
            </span>
            <span className="kx-line block" style={{ "--i": 2 } as React.CSSProperties}>
              {slide.tail}
            </span>
          </h2>
          <p className="kx-line mt-4 text-lg leading-snug text-white/90 sm:text-xl" style={{ "--i": 3 } as React.CSSProperties}>
            {slide.body[0]}
            <br />
            {slide.body[1]}
          </p>
          <Link
            href={slide.href}
            tabIndex={active ? 0 : -1}
            className="kx-cta mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-b from-[#ffd23f] to-[#f5a800] px-8 py-3 text-lg font-extrabold text-[#0b1a45] shadow-[0_10px_30px_-8px_rgba(245,168,0,0.8)] lg:hidden"
          >
            Shop Now <ChevronRight size={20} strokeWidth={3} />
          </Link>
        </div>
      </div>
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
      className={`relative overflow-hidden bg-[#0b1a45] text-white ${paused ? "kx-paused" : ""}`}
    >
      {slides.map((slide, i) => (
        <div
          key={slide.key}
          aria-hidden={i !== index}
          aria-roledescription="slide"
          className={`kx-slide transition-opacity duration-700 ${i === index ? "is-active relative opacity-100" : "pointer-events-none absolute inset-0 opacity-0"}`}
        >
          <SlidePanel slide={slide} active={i === index} />
        </div>
      ))}

      <button type="button" aria-label="Previous slide" onClick={() => go(-1)} className="absolute left-4 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-[#030a23]/70 text-white transition-transform hover:scale-110 hover:bg-[#030a23] sm:grid">
        <ChevronLeft size={22} />
      </button>
      <button type="button" aria-label="Next slide" onClick={() => go(1)} className="absolute right-4 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-[#030a23]/70 text-white transition-transform hover:scale-110 hover:bg-[#030a23] sm:grid">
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
            className="kx-dot h-3 w-3 rounded-full bg-white/70 hover:bg-white"
          />
        ))}
      </div>
    </section>
  );
}
