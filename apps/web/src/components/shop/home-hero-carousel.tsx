"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BadgePercent, ChevronLeft, ChevronRight, Coins, Gift, ShieldCheck, Sparkles, Truck, Zap } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

interface Shot {
  id: string;
  imageUrl: string | null;
  title: string;
}

const slides = [
  {
    id: "shop",
    label: "Fast & Reliable Shopping",
    title: ["Everything You Need,", "Delivered to Your Door"],
    body: "Shop from multiple trusted sellers, enjoy great deals, rewards and fast delivery.",
    cta: "Shop Now",
    href: "/search",
    benefits: [
      [Truck, "Pincode Check"],
      [Zap, "Great Offers"],
      [ShieldCheck, "Trusted Sellers"],
    ],
  },
  {
    id: "deals",
    label: "KRACS Mega Deals Festival",
    title: ["Big Deals.", "Bigger Savings!"],
    body: "Discover exciting deals, exclusive discounts and amazing offers across your favourite categories.",
    cta: "Explore Deals",
    href: "/deals",
    benefits: [
      [BadgePercent, "Exclusive Discounts"],
      [Sparkles, "Top Sellers"],
      [Zap, "Limited-Time Offers"],
    ],
  },
  {
    id: "rewards",
    label: "KRACS Rewards",
    title: ["Shop More. Earn More.", "Save More."],
    body: "Enjoy exciting rewards, collect points on eligible purchases and unlock exclusive customer benefits.",
    cta: "Explore Rewards",
    href: "/rewards",
    benefits: [
      [Coins, "Earn Reward Points"],
      [Gift, "Exclusive Offers"],
      [Sparkles, "More Savings"],
    ],
  },
] as const;

export function HomeHeroCarousel({ shots, maxOff }: { shots: Shot[]; maxOff: number }) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [hovering, setHovering] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const count = slides.length;
  const paused = hovering || focused;

  const go = useCallback((next: number) => {
    setIndex((next + count) % count);
  }, [count]);

  useEffect(() => {
    if (reduce || paused || hidden) return;
    const timer = window.setInterval(() => go(index + 1), 5000);
    return () => window.clearInterval(timer);
  }, [reduce, paused, hidden, index, go]);

  useEffect(() => {
    function onVisibility() {
      setHidden(document.hidden);
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    const urls = ["/deals/hero-cream.jpg", "/rewards/gift.jpg", ...shots.map((shot) => shot.imageUrl).filter((url): url is string => Boolean(url))];
    const links = urls.map((href) => {
      const link = document.createElement("link");
      link.rel = "preload";
      link.as = "image";
      link.href = href;
      document.head.appendChild(link);
      return link;
    });
    return () => links.forEach((link) => link.remove());
  }, [shots]);

  function onPointerUp(event: React.PointerEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest("a, button")) return;
    const start = Number(event.currentTarget.dataset.x || 0);
    const delta = event.clientX - start;
    if (Math.abs(delta) < 48) return;
    go(delta < 0 ? index + 1 : index - 1);
  }

  const slide = slides[index];

  return (
    <section
      aria-roledescription="carousel"
      aria-label="KRACS promotions"
      tabIndex={0}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
        event.preventDefault();
        go(event.key === "ArrowRight" ? index + 1 : index - 1);
      }}
      onPointerDown={(event) => {
        event.currentTarget.dataset.x = String(event.clientX);
      }}
      onPointerUp={onPointerUp}
      className="group relative touch-pan-y overflow-hidden rounded-[28px] bg-[linear-gradient(90deg,#fff8df_0%,#fff3c4_55%,#ffe58a_100%)] outline-none focus-visible:ring-2 focus-visible:ring-[#1a1a1a]"
    >
      <div className="relative min-h-[560px] sm:min-h-[520px] lg:min-h-[460px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={slide.id}
            initial={reduce ? undefined : { opacity: 0, x: 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? undefined : { opacity: 0, x: -28 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="grid items-center gap-6 px-6 pb-14 pt-8 lg:absolute lg:inset-0 lg:grid-cols-[1.05fr_0.95fr] lg:pl-20 lg:pr-12"
          >
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-1 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-[#8a5a00]">
                <Zap size={13} /> {slide.label}
              </p>
              <h1 className="mt-4 text-4xl font-extrabold leading-[1.05] tracking-tight text-[#1a1a1a] xl:text-5xl">
                {slide.title[0]}
                <br className="hidden xl:block" /> {slide.title[1]}
              </h1>
              <p className="mt-4 max-w-md text-sm leading-6 text-[#5c5344] sm:text-base">{slide.body}</p>
              <Link href={slide.href} className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#1a1a1a] px-5 py-3 text-sm font-semibold text-white">
                {slide.cta} <span aria-hidden>→</span>
              </Link>
              <div className="mt-6 flex flex-wrap gap-4 text-xs font-semibold text-[#3d3424]">
                {slide.benefits.map(([Icon, label]) => (
                  <span key={label} className="inline-flex items-center gap-1">
                    <Icon size={14} /> {label}
                  </span>
                ))}
              </div>
            </div>
            <HeroArt slide={slide.id} shots={shots} maxOff={maxOff} reduce={Boolean(reduce)} />
          </motion.div>
        </AnimatePresence>
      </div>

      <button type="button" aria-label="Previous promotion" onClick={() => go(index - 1)} className="absolute left-3 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#1a1a1a] shadow-sm transition hover:bg-white md:grid md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
        <ChevronLeft size={18} />
      </button>
      <button type="button" aria-label="Next promotion" onClick={() => go(index + 1)} className="absolute right-3 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#1a1a1a] shadow-sm transition hover:bg-white md:grid md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
        <ChevronRight size={18} />
      </button>

      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5">
        {slides.map((item, itemIndex) => (
          <button
            key={item.id}
            type="button"
            aria-label={`Show ${item.label}`}
            aria-current={itemIndex === index ? "true" : undefined}
            onClick={() => go(itemIndex)}
            className="grid h-8 min-w-8 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1a1a1a]"
          >
            <span className={`block h-1.5 rounded-full transition-all duration-300 ${itemIndex === index ? "w-5 bg-[#1a1a1a]" : "w-1.5 bg-[#1a1a1a]/30"}`} />
          </button>
        ))}
      </div>
    </section>
  );
}

function HeroArt({ slide, shots, maxOff, reduce }: { slide: string; shots: Shot[]; maxOff: number; reduce: boolean }) {
  const float = reduce ? undefined : { y: [0, -6, 0] };
  const transition = reduce ? undefined : { duration: 5.5, repeat: Infinity, ease: "easeInOut" as const };
  return (
    <div className="relative mx-auto h-[280px] w-full max-w-[480px] sm:h-[340px]">
      {slide !== "deals" ? (
        <motion.div animate={float} transition={transition} className="absolute bottom-6 left-0 right-0 mx-auto h-[190px] w-[min(320px,86%)] rounded-[40px] bg-[#FFD000] shadow-[0_20px_40px_rgba(180,130,0,0.25)] sm:h-[210px]">
          <div className="absolute -top-8 left-12 right-12 h-9 rounded-t-[22px] border-[7px] border-[#e0ac00] border-b-0" />
          {slide === "rewards" ? <span className="absolute inset-x-8 top-8 bottom-10 rounded-[28px] bg-[#f3e8ff]" /> : null}
          <p className="absolute bottom-6 left-0 right-0 text-center text-4xl font-black tracking-tight text-[#1a1a1a]">KRACS</p>
        </motion.div>
      ) : null}
      {slide === "shop"
        ? shots.slice(0, 4).map((product, shotIndex) => (
            <img
              key={product.id}
              src={product.imageUrl || ""}
              alt={product.title}
              className="absolute rounded-2xl border-4 border-white object-cover shadow-lg"
              style={{
                width: ["24%", "19%", "21%", "17%"][shotIndex],
                aspectRatio: "1",
                top: ["22%", "8%", "18%", "36%"][shotIndex],
                left: ["14%", "34%", "50%", "30%"][shotIndex],
                zIndex: [2, 3, 2, 4][shotIndex],
              }}
            />
          ))
        : null}
      {slide === "deals" ? (
        <img src="/deals/hero-cream.jpg" alt="KRACS shopping bag, gift and products" className="absolute inset-x-0 top-2 z-[2] h-[250px] w-full object-contain [mask-image:radial-gradient(ellipse_at_center,#000_58%,transparent_80%)] sm:h-[300px]" />
      ) : null}
      {slide === "rewards" ? (
        <img src="/rewards/gift.jpg" alt="Yellow gift box and gold reward coins" className="absolute left-1/2 top-0 z-[2] h-[210px] w-[78%] -translate-x-1/2 object-contain mix-blend-multiply [mask-image:radial-gradient(ellipse_at_center,#000_28%,transparent_68%)] sm:h-[240px]" />
      ) : null}
      {slide === "shop" ? (
        <motion.div animate={reduce ? undefined : { y: [0, -5, 0] }} transition={reduce ? undefined : { duration: 4.2, repeat: Infinity, ease: "easeInOut" }} className="absolute bottom-12 right-1 z-10 flex items-center gap-2 rounded-2xl bg-white px-3 py-2 text-xs font-bold shadow-md">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#fff4cc] text-lg">🚚</span>
          <span>Check delivery<br />for your pincode</span>
        </motion.div>
      ) : null}
      {slide === "deals" && maxOff > 0 ? (
        <p className="absolute right-2 top-4 z-10 rounded-2xl bg-white px-3 py-2 text-center text-[11px] font-bold shadow-md">
          Up to {maxOff}% off
        </p>
      ) : null}
      {slide === "rewards" ? (
        <p className="absolute right-1 top-3 z-10 flex items-center gap-2 rounded-2xl bg-white px-3 py-2 text-xs font-bold shadow-md">
          <Coins size={14} className="text-[#7c3aed]" /> Points on eligible orders
        </p>
      ) : null}
    </div>
  );
}
