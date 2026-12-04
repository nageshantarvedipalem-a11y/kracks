"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState, type ComponentType } from "react";
import {
  BadgeCheck,
  Box,
  ChevronDown,
  Headphones,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  Send,
  ShieldCheck,
  ShoppingCart,
  Store,
  Truck,
  UserRound,
  Users,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { api } from "@/lib/api";

const customerPoints = [
  "Buy from multiple verified sellers",
  "Wide variety and unique products",
  "Best prices with exciting offers",
  "Secure payments and easy returns",
  "Single, convenient shopping experience",
];

const sellerPoints = [
  "List and sell your products easily",
  "Reach customers shopping on KRACS",
  "Manage orders, inventory and earnings in one place",
  "Get the sales reports the seller panel already provides",
  "Grow your brand with KRACS's trusted platform",
];

const steps = [
  { icon: Store, title: "1. Sellers Join", body: "Register and get verified by KRACS" },
  { icon: Package, title: "2. List Products", body: "Add your products with prices and stock" },
  { icon: ShoppingCart, title: "3. Customers Shop", body: "Discover and buy from multiple sellers" },
  { icon: Truck, title: "4. Sellers Fulfill", body: "Pack and deliver orders to customers" },
  { icon: Users, title: "5. Grow Together", body: "Increase sales and reach more customers" },
];

const faqs = [
  {
    q: "What is a multi-vendor marketplace?",
    a: "KRACS lets many independent sellers list on one shop. You check out once, and each seller ships only their own products.",
  },
  {
    q: "How can I become a seller on KRACS?",
    a: "Create an account, choose to sell, and submit your business name. Selling opens after KRACS approves the seller account.",
  },
  {
    q: "Are the sellers verified?",
    a: "A seller can publish products only after the account is approved. Pending sellers stay off the public shop.",
  },
  {
    q: "How are payments and deliveries handled?",
    a: "You pay once for the whole cart. KRACS splits the order by seller, and each seller delivers their own share.",
  },
];

const subjects = ["Selling on KRACS", "Orders and delivery", "Payments", "Something else"];

interface Marketplace {
  sellers: number;
  products: number;
  customers: number;
}

const count = new Intl.NumberFormat("en-IN");

export function MultiVendorView() {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(0);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [stats, setStats] = useState<Marketplace | null>(null);

  useEffect(() => {
    api<Marketplace>("/marketplace").then(setStats).catch(() => setStats(null));
  }, []);

  const rise = reduce ? {} : { initial: { opacity: 0, y: 12 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true }, transition: { duration: 0.4 } };
  const hover = reduce ? undefined : { y: -3 };

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");
    setSent("");
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") || "").trim();
    const email = String(form.get("email") || "").trim();
    const phone = String(form.get("phone") || "").replace(/\s/g, "");
    const subject = String(form.get("subject") || "").trim();
    const message = String(form.get("message") || "").trim();
    if (name.length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Enter a valid email address.");
      return;
    }
    if (phone && !/^[6-9]\d{9}$/.test(phone)) {
      setError("Enter a 10-digit Indian mobile number, or leave the phone field empty.");
      return;
    }
    if (!subjects.includes(subject)) {
      setError("Choose a subject.");
      return;
    }
    if (message.length < 4) {
      setError("Write a short message.");
      return;
    }
    setPending(true);
    const formElement = event.currentTarget;
    const body = `${message}\n\nFrom ${name} · ${email}${phone ? ` · ${phone}` : ""}`;
    try {
      await api("/support/tickets", { method: "POST", body: JSON.stringify({ subject, body }) });
      formElement.reset();
      setSent("Message sent. KRACS can reply from your account.");
    } catch (caught) {
      const status = caught && typeof caught === "object" && "status" in caught ? Number(caught.status) : 0;
      setError(status === 401 ? "Sign in to send this message so KRACS can reply on your account." : caught instanceof Error ? caught.message : "The message could not be sent.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="market mx-auto max-w-[1180px] space-y-8 px-4 py-6">
      <motion.section initial={reduce ? undefined : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid items-center gap-6 overflow-hidden rounded-[28px] bg-[linear-gradient(100deg,#fff6d4_0%,#ffe9a3_100%)] p-5 sm:p-8 lg:grid-cols-[1.05fr_0.95fr] lg:p-10">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#8a6500]"><Store size={14} /> KRACS Multi-Vendor Marketplace</p>
          <h1 className="mt-4 max-w-xl text-[2rem] font-black leading-[1.08] tracking-tight sm:text-5xl">A Marketplace for Multiple Sellers</h1>
          <p className="mt-4 max-w-lg text-sm leading-6 text-[#5c5344] sm:text-base">Shop from a wide range of trusted sellers, discover unique products, and enjoy great prices — all in one place.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/" className="rounded-full bg-[#f6b423] px-5 py-3 text-sm font-bold text-[#1a1a1a]">Shop Now →</Link>
            <Link href="/register?account=seller" className="rounded-full border border-[#ead9a4] bg-white px-5 py-3 text-sm font-bold">Become a Seller →</Link>
          </div>
        </div>
        <div className="relative min-h-[280px] sm:min-h-[360px]">
          <img src="/multi-vendor/storefront.jpg" alt="KRACS multi-vendor storefront" className="h-[280px] w-full rounded-[24px] bg-[#fff8e8] object-contain sm:h-[360px]" />
          <Chip className="left-3 top-4" icon={Users} title="Multiple Trusted Sellers" />
          <Chip className="right-3 top-4" icon={BadgeCheck} title="Great Prices & Deals" />
          <Chip className="bottom-4 left-3" icon={Box} title="Wide Product Range" />
          <Chip className="bottom-4 right-3" icon={ShieldCheck} title="Verified Sellers" />
        </div>
      </motion.section>

      <section className="grid gap-4 lg:grid-cols-2">
        <motion.article {...rise} whileHover={hover} className="grid gap-4 rounded-[28px] bg-[#f4efff] p-6 sm:grid-cols-[1fr_0.8fr] sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-black"><UserRound size={22} className="text-[#7c5cbf]" /> For Customers</h2>
            <p className="mt-2 text-sm font-semibold text-[#5c5470]">Why shop on KRACS?</p>
            <ul className="mt-3 space-y-2 text-sm text-[#333]">
              {customerPoints.map((point) => <li key={point} className="flex gap-2"><span className="text-[#1aa34a]">✓</span>{point}</li>)}
            </ul>
          </div>
          <img src="/multi-vendor/customer.jpg" alt="Customer shopping on her phone" className="h-52 w-full rounded-3xl object-cover sm:h-56" />
        </motion.article>
        <motion.article {...rise} whileHover={hover} className="grid gap-4 rounded-[28px] bg-[#e8f8ee] p-6 sm:grid-cols-[1fr_0.8fr] sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-black"><Store size={22} className="text-[#1f9d55]" /> For Sellers</h2>
            <p className="mt-2 text-sm font-semibold text-[#3d6b4e]">Grow your business with KRACS</p>
            <ul className="mt-3 space-y-2 text-sm text-[#333]">
              {sellerPoints.map((point) => <li key={point} className="flex gap-2"><span className="text-[#1aa34a]">✓</span>{point}</li>)}
            </ul>
          </div>
          <img src="/multi-vendor/seller.jpg" alt="Seller wearing a KRACS apron" className="h-52 w-full rounded-3xl object-cover object-top sm:h-56" />
        </motion.article>
      </section>

      <section id="how-multi-vendor" className="scroll-mt-24">
        <h2 className="text-center text-2xl font-black">How KRACS Multi-Vendor Works</h2>
        <ol className="mt-6 grid gap-6 md:grid-cols-5">
          {steps.map((step, index) => (
            <motion.li key={step.title} {...rise} transition={{ delay: reduce ? 0 : index * 0.06, duration: 0.4 }} className="relative px-2 text-center">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#fff4cc] text-[#c48a00]"><step.icon size={22} /></span>
              <p className="mt-3 text-sm font-black">{step.title}</p>
              <p className="mt-1 text-sm leading-5 text-[#666]">{step.body}</p>
              {index < steps.length - 1 ? <span className="absolute -right-1 top-5 hidden text-2xl font-black text-[#f6b423] md:block" aria-hidden>›</span> : null}
            </motion.li>
          ))}
        </ol>
      </section>

      {stats ? (
        <section className="grid gap-3 rounded-[28px] bg-[#fff8e6] px-4 py-5 sm:grid-cols-3">
          {[
            [Users, stats.sellers, "Approved sellers"] as const,
            [Box, stats.products, "Live products"] as const,
            [UserRound, stats.customers, "Customer accounts"] as const,
          ].map(([Icon, value, label]) => (
            <div key={String(label)} className="flex items-center justify-center gap-3 py-2">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-[#e0a100]"><Icon size={20} /></span>
              <span>
                <span className="block text-2xl font-black">{count.format(Number(value))}</span>
                <span className="block text-xs text-[#777]">{String(label)}</span>
              </span>
            </div>
          ))}
        </section>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <article className="grid items-center gap-4 overflow-hidden rounded-[28px] bg-[#1c140c] p-6 text-white sm:grid-cols-[1fr_1fr]">
          <div>
            <h2 className="text-3xl font-black leading-tight">Become a Seller on KRACS</h2>
            <p className="mt-3 text-sm leading-6 text-white/80">List your products, reach customers shopping on KRACS, and grow your business online.</p>
            <Link href="/register?account=seller" className="mt-5 inline-flex rounded-full bg-[#f6b423] px-5 py-3 text-sm font-bold text-[#1a1a1a]">Register as a Seller →</Link>
          </div>
          <img src="/multi-vendor/seller-desk.jpg" alt="KRACS seller panel on a laptop beside a packed order" className="aspect-[16/10] w-full rounded-2xl object-cover" />
        </article>
        <article className="rounded-[28px] border border-[#f0f0f0] bg-white p-6">
          <h2 className="text-xl font-black">Frequently Asked Questions</h2>
          <div className="mt-2 divide-y divide-[#f3f3f3]">
            {faqs.map((item, index) => {
              const active = open === index;
              return (
                <div key={item.q}>
                  <button type="button" aria-expanded={active} onClick={() => setOpen(active ? -1 : index)} className="flex min-h-11 w-full items-center justify-between gap-3 py-3 text-left text-sm font-semibold">
                    {item.q}
                    <ChevronDown size={16} className={`shrink-0 transition ${active ? "rotate-180" : ""}`} />
                  </button>
                  <AnimatePresence initial={false}>
                    {active ? (
                      <motion.p initial={reduce ? undefined : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={reduce ? undefined : { height: 0, opacity: 0 }} className="overflow-hidden text-sm leading-6 text-[#666]">
                        <span className="block pb-3">{item.a}</span>
                      </motion.p>
                    ) : null}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      <section className="grid gap-4 overflow-hidden rounded-[28px] bg-[#fff4cc] lg:grid-cols-[0.8fr_1.2fr]">
        <div className="p-6 lg:p-8">
          <p className="text-sm font-semibold text-[#8a6a12]">Get in Touch</p>
          <h2 className="mt-2 text-4xl font-black">Contact Us</h2>
          <p className="mt-3 max-w-sm text-sm leading-6 text-[#5c5344]">Have a question, suggestion or need support? Our team is here to help you.</p>
          <ul className="mt-6 space-y-3 text-sm font-semibold">
            <li className="flex items-center gap-2"><Phone size={16} /> +91 79930 26544</li>
            <li className="flex items-center gap-2"><Mail size={16} /> support@kracs.in</li>
            <li className="flex items-center gap-2"><MapPin size={16} /> Hyderabad, Telangana – 500081</li>
          </ul>
          <Headphones className="mt-8 text-[#1a1a1a]" size={72} />
        </div>
        <form onSubmit={onSubmit} noValidate className="m-3 rounded-[24px] bg-white p-5 shadow-sm lg:m-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Your Name *" name="name" placeholder="Enter your name" autoComplete="name" icon={UserRound} />
            <Field label="Email Address *" name="email" type="email" placeholder="Enter your email" autoComplete="email" icon={Mail} />
            <Field label="Phone Number" name="phone" type="tel" placeholder="Enter your phone number" autoComplete="tel" icon={Phone} />
            <label className="text-sm font-semibold">
              Subject *
              <span className="relative mt-1 block">
                <select name="subject" defaultValue="" required className="h-11 w-full appearance-none rounded-xl border border-[#eee] bg-[#fafafa] px-3 text-sm font-medium outline-none focus:border-[#f6b423] focus:ring-2 focus:ring-[#ffe9a3]">
                  <option value="" disabled>Select a subject</option>
                  {subjects.map((subject) => <option key={subject}>{subject}</option>)}
                </select>
                <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#999]" />
              </span>
            </label>
          </div>
          <label className="mt-3 block text-sm font-semibold">
            Your Message *
            <span className="relative mt-1 block">
              <MessageSquare size={16} className="pointer-events-none absolute left-3 top-3 text-[#b9b9b9]" />
              <textarea name="message" required minLength={4} rows={4} placeholder="Write your message here..." className="w-full rounded-xl border border-[#eee] bg-[#fafafa] py-2 pl-10 pr-3 text-sm font-medium outline-none focus:border-[#f6b423] focus:ring-2 focus:ring-[#ffe9a3]" />
            </span>
          </label>
          {error ? <p className="mt-2 text-sm text-[#b42318]" role="alert">{error} {error.startsWith("Sign in") ? <Link href="/login" className="font-bold underline">Sign in</Link> : null}</p> : null}
          {sent ? <p className="mt-2 text-sm font-semibold text-[#067647]" role="status">{sent}</p> : null}
          <button type="submit" disabled={pending} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#f6b423] py-3 text-sm font-bold disabled:opacity-60">
            <Send size={15} /> {pending ? "Sending…" : "Send Message"}
          </button>
        </form>
      </section>
    </div>
  );
}

function Chip({ className, icon: Icon, title }: { className: string; icon: ComponentType<{ size?: number }>; title: string }) {
  return (
    <span className={`absolute hidden items-center gap-2 rounded-2xl bg-white px-3 py-2 text-xs font-bold shadow-[0_8px_20px_rgba(80,50,0,0.08)] sm:flex ${className}`}>
      <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#fff4cc] text-[#8a5a00]"><Icon size={16} /></span>
      {title}
    </span>
  );
}

function Field({ label, name, placeholder, type = "text", autoComplete, icon: Icon }: { label: string; name: string; placeholder: string; type?: string; autoComplete?: string; icon: ComponentType<{ size?: number; className?: string }> }) {
  return (
    <label className="text-sm font-semibold">
      {label}
      <span className="relative mt-1 block">
        <Icon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#b9b9b9]" />
        <input name={name} type={type} required={label.includes("*")} autoComplete={autoComplete} placeholder={placeholder} className="h-11 w-full rounded-xl border border-[#eee] bg-[#fafafa] pl-10 pr-3 text-sm font-medium outline-none focus:border-[#f6b423] focus:ring-2 focus:ring-[#ffe9a3]" />
      </span>
    </label>
  );
}
