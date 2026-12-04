"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import {
  BadgePercent,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardCheck,
  Coins,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Wallet,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { api } from "@/lib/api";

interface Programme {
  enabled: boolean;
  providerConnected: boolean;
  providerName: string | null;
  plans: unknown[];
  interest: null;
  fees: null;
  penalties: null;
  checkoutAvailable: boolean;
}

interface Account {
  emailOnFile: boolean;
  application: { id: string; status: string; createdAt: string } | null;
  limitPaise: null;
  availablePaise: null;
  usedPaise: null;
  pendingPaise: null;
  repayments: unknown[];
  checkoutAvailable: boolean;
}

export function BuyLaterView() {
  const reduce = useReducedMotion();
  const [programme, setProgramme] = useState<Programme | null>(null);
  const [account, setAccount] = useState<"loading" | "guest" | "member">("loading");
  const [profile, setProfile] = useState<Account | null>(null);
  const [open, setOpen] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function loadAccount() {
    return api<Account>("/buy-later/me")
      .then((data) => {
        setProfile(data);
        setAccount("member");
      })
      .catch(() => setAccount("guest"));
  }

  useEffect(() => {
    api<Programme>("/buy-later/programme").then(setProgramme).catch(() => setProgramme(null));
    void loadAccount();
  }, []);

  const rise = reduce ? {} : { initial: { opacity: 0, y: 12 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true }, transition: { duration: 0.4 } };
  const tap = reduce ? undefined : { scale: 0.98 };
  const hover = reduce ? undefined : { scale: 1.02 };

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  async function onApply(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    setSending(true);
    try {
      const result = await api<{ alreadySubmitted: boolean }>("/buy-later/applications", {
        method: "POST",
        body: JSON.stringify({ consent }),
      });
      setNotice(result.alreadySubmitted ? "This request was already saved. No spending limit was issued." : "Request saved. It is waiting for a financing provider. No spending limit was issued.");
      await loadAccount();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The request could not be saved.");
    } finally {
      setSending(false);
    }
  }

  const faqs = [
    ["What is KRACS Buy Later?", "Buy Later is a planned way to shop now and pay on a schedule from a financing provider. No provider is connected, so the option is not available at checkout."],
    ["How do I activate Buy Later?", "Sign in and send a request from this page. The request is saved as waiting for a provider. It does not approve credit or create a spending limit."],
    ["What is my spending limit?", profile?.application ? "Your request is saved, and no spending limit has been approved." : "No spending limit is available. This page will not show a sample limit."],
    ["Can I pay in EMIs?", programme?.plans.length ? "Published repayment plans are listed on this page." : "No EMI or repayment plan has been published."],
    ["What happens if I miss a payment?", programme?.penalties ? "The published penalty terms apply." : "No missed-payment penalty has been published because no repayment plan exists."],
    ["Are there any additional charges?", programme?.fees || programme?.interest ? "Published fees and interest are shown before you confirm a plan." : "No interest rate or fee has been published."],
    ["Can I return products purchased using Buy Later?", "No Buy Later purchase can be made until a provider is connected. A normal KRACS return follows the order’s published return window."],
  ] as const;
  const visible = showAll ? faqs : faqs.slice(0, 5);

  return (
    <div className="market mx-auto max-w-[1180px] space-y-8 px-4 py-6">
      <motion.section initial={reduce ? undefined : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="overflow-hidden rounded-[28px] bg-[linear-gradient(100deg,#fff6d4_0%,#ffe9a3_100%)]">
        <div className="grid items-center gap-4 p-5 sm:p-7 lg:grid-cols-[0.9fr_1.05fr_168px] lg:p-8">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#8a6500]"><CalendarDays size={14} /> KRACS Buy Later</p>
            <h1 className="mt-4 max-w-xl text-[2rem] font-black leading-[1.08] tracking-tight sm:text-5xl">Shop Now, Pay Later on KRACS</h1>
            <p className="mt-4 max-w-md text-sm leading-6 text-[#5c5344] sm:text-base">Get what you love today and pay for it later in easy and flexible payment options.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <motion.button type="button" onClick={() => scrollTo("activate-buy-later")} whileHover={hover} whileTap={tap} className="rounded-full bg-[#f6b423] px-5 py-3 text-sm font-bold">Activate Buy Later →</motion.button>
              <motion.button type="button" onClick={() => scrollTo("how-buy-later-works")} whileHover={hover} whileTap={tap} className="rounded-full border border-[#ead9a4] bg-white px-5 py-3 text-sm font-bold">How It Works</motion.button>
            </div>
          </div>
          <div className="relative min-h-[240px] sm:min-h-[320px]">
            <motion.img src="/buy-later/hero.jpg" alt="A shopper with a phone, shopping bags and a confirmed order" className="absolute inset-0 h-full w-full rounded-[24px] object-cover object-center" animate={reduce ? undefined : { y: [0, -6, 0] }} transition={reduce ? undefined : { duration: 5.5, repeat: Infinity, ease: "easeInOut" }} />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-1">
            {[
              ["Buy Now, Pay Later", CalendarDays],
              ["Repayment Options", Coins],
              ["Safe & Secure", ShieldCheck],
            ].map(([label, Icon], index) => (
              <motion.article key={String(label)} animate={reduce || index !== 0 ? undefined : { y: [0, -5, 0] }} transition={{ duration: 4.6, repeat: Infinity, ease: "easeInOut" }} className="rounded-2xl bg-white p-3 shadow-sm">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-[#fff4cc] text-[#c48a00]"><Icon size={15} /></span>
                <p className="mt-2 text-xs font-black leading-4">{String(label)}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </motion.section>

      <section>
        <h2 className="text-2xl font-black"><Sparkles className="mr-2 inline text-[#e0a100]" size={18} />Why Use Buy Later on KRACS?</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_1.25fr]">
          {[
            [Zap, "bg-[#fff8e4]", "Eligibility Review", "A provider reviews each request. Approval is not guaranteed."],
            [CalendarDays, "bg-[#f6f1ff]", "Flexible Repayment", "A schedule appears only when a provider publishes one."],
            [BadgePercent, "bg-[#fff8e4]", "Approved Limits", "A limit is shown only after a provider approves one."],
            [ShieldCheck, "bg-[#fff8e4]", "Secure Requests", "Requests stay on your KRACS account."],
          ].map(([Icon, tone, title, body], index) => (
            <motion.article key={String(title)} {...rise} transition={{ delay: reduce ? 0 : index * 0.06 }} whileHover={reduce ? undefined : { y: -4 }} className={`rounded-[22px] p-4 text-center ${tone}`}>
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-white text-[#e0a100]"><Icon size={18} /></span>
              <h3 className="mt-3 text-sm font-black leading-5">{String(title)}</h3>
              <p className="text-sm leading-5 text-[#666]">{String(body)}</p>
            </motion.article>
          ))}
          <motion.article {...rise} className="relative flex min-h-[168px] flex-col justify-end overflow-hidden rounded-[22px] bg-[linear-gradient(120deg,#6d28d9,#8b5cf6)] p-4 text-white sm:col-span-2 lg:col-span-1">
            <img src="/buy-later/bags.jpg" alt="" className="absolute inset-y-0 right-0 h-full w-[46%] object-cover" />
            <h3 className="relative max-w-[8rem] text-xl font-black leading-tight">Shop Now. Pay later when eligible.</h3>
            <Link href="/" className="relative mt-3 inline-flex w-fit rounded-full bg-white px-3 py-2 text-xs font-bold text-[#5b21b6]">Explore Products →</Link>
          </motion.article>
        </div>
      </section>

      <section id="how-buy-later-works" className="scroll-mt-24">
        <h2 className="text-center text-2xl font-black">How Buy Later Works?</h2>
        <ol className="mt-6 grid gap-6 md:grid-cols-4">
          {[
            [ShoppingCart, "1. Shop", "Add your favourite products to cart."],
            [Wallet, "2. Choose Buy Later", "Select Buy Later at checkout, if eligible."],
            [ClipboardCheck, "3. Get Approved", "Complete the provider’s eligibility and approval process."],
            [CalendarDays, "4. Pay Later", "Repay according to the confirmed payment schedule."],
          ].map(([Icon, title, body], index) => (
            <motion.li key={String(title)} {...rise} transition={{ delay: reduce ? 0 : index * 0.08 }} className="relative px-2 text-center">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#fff4cc] text-[#c48a00]"><Icon size={22} /></span>
              <h3 className="mt-3 font-black">{String(title)}</h3>
              <p className="mx-auto mt-1 max-w-[14rem] text-sm leading-6 text-[#666]">{String(body)}</p>
              {index < 3 ? <span className="absolute -right-1 top-5 hidden text-2xl font-black text-[#f6b423] md:block" aria-hidden>›</span> : null}
            </motion.li>
          ))}
        </ol>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="overflow-hidden rounded-[28px] bg-[linear-gradient(120deg,#6d28d9,#7c3aed)] p-6 text-white sm:grid sm:grid-cols-[1fr_180px] sm:items-center">
          <div>
            <h2 className="text-2xl font-black">Your Buy Later Limit</h2>
            <p className="mt-2 text-sm leading-6 text-white/85">{profile?.application ? "Your request is saved. No spending limit has been approved." : "Shop now and pay later up to a limit only after a provider approves one."}</p>
            <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
              {[
                ["Status", profile?.application ? "Awaiting provider" : account === "guest" ? "Sign in required" : "Not requested"],
                ["Approved limit", "Not available"],
                ["Available", "Not available"],
                ["Used", "Not available"],
                ["Pending repayments", profile ? "None" : "Not available"],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl bg-white/10 px-3 py-2">
                  <dt className="text-white/70">{label}</dt>
                  <dd className="font-bold">{value}</dd>
                </div>
              ))}
            </dl>
            <button type="button" onClick={() => scrollTo("activate-buy-later")} className="mt-4 rounded-full bg-[#1a1a1a] px-4 py-2.5 text-sm font-bold">Check Eligibility →</button>
          </div>
          <img src="/buy-later/wallet.jpg" alt="Purple wallet and a rupee coin" className="mt-4 h-36 w-full rounded-2xl object-cover sm:mt-0 sm:h-40" />
        </article>
        <article className="rounded-[28px] border border-[#e7f6ea] bg-[#f4fff7] p-6 sm:grid sm:grid-cols-[1fr_150px] sm:items-center">
          <div>
            <h2 className="text-2xl font-black">Who Can Use Buy Later?</h2>
            <ul className="mt-4 space-y-2.5 text-sm leading-6 text-[#3d4a40]">
              {[
                "A registered KRACS customer.",
                "A valid email on the account.",
                "These checks are not a lending decision.",
                "A financing provider must assess eligibility.",
                "No other eligibility conditions are published.",
              ].map((line) => (
                <li key={line} className="flex gap-2"><Check size={16} className="mt-1 shrink-0 text-[#16a34a]" /> {line}</li>
              ))}
            </ul>
          </div>
          <img src="/buy-later/check.jpg" alt="Checklist" className="mt-4 h-32 w-full rounded-2xl object-cover sm:mt-0" />
        </article>
      </section>

      <section id="activate-buy-later" className="scroll-mt-24 rounded-[28px] bg-white p-6 shadow-[0_8px_24px_rgba(0,0,0,0.04)]">
        <h2 className="text-2xl font-black">Check Eligibility</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#666]">
          {programme?.providerConnected
            ? "A financing provider is connected."
            : "No financing provider is connected. Sending a request does not approve credit, create a limit, or add Buy Later at checkout."}
          {programme?.providerName ? ` Provider name on file: ${programme.providerName}.` : ""}
        </p>
        {account === "loading" ? <p className="mt-4 text-sm text-[#777]">Checking your account…</p> : null}
        {account === "guest" ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#fffaf0] px-4 py-3">
            <p className="text-sm">Sign in to see your Buy Later status. A sample limit is not shown.</p>
            <Link href="/login" className="rounded-full bg-[#f6b423] px-4 py-2 text-sm font-bold">Login to Continue</Link>
          </div>
        ) : null}
        {account === "member" && profile ? (
          <form onSubmit={onApply} className="mt-4 max-w-xl space-y-3">
            <p className="text-sm"><span className="font-bold">Upcoming payments:</span> none. <span className="font-bold">Completed:</span> none. <span className="font-bold">Overdue:</span> none.</p>
            {profile.application ? (
              <p className="rounded-2xl bg-[#fff8e4] px-4 py-3 text-sm" role="status">Request saved on {new Date(profile.application.createdAt).toLocaleDateString("en-IN")}. Status: waiting for a financing provider.</p>
            ) : (
              <>
                {!programme?.enabled ? <p className="text-sm">Buy Later requests are turned off.</p> : null}
                {!profile.emailOnFile ? <p className="text-sm">Add an email to your account before sending a request.</p> : null}
                <label className="flex items-start gap-2 text-sm leading-6">
                  <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1" />
                  I understand this request does not approve a spending limit, set an interest rate, or create a repayment plan.
                </label>
                <button type="submit" disabled={sending || !consent || programme?.enabled === false || !profile.emailOnFile} className="rounded-full bg-[#1a1a1a] px-5 py-3 text-sm font-bold text-white disabled:opacity-40">
                  {sending ? "Saving…" : "Submit request"}
                </button>
              </>
            )}
            {notice ? <p className="text-sm text-[#067647]" role="status">{notice}</p> : null}
            {error ? <p className="text-sm text-[#b42318]" role="alert">{error}</p> : null}
          </form>
        ) : null}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-[28px] bg-[#fffaf0] p-6">
          <h2 className="flex items-center gap-2 font-black"><ShoppingBag size={18} className="text-[#e0a100]" /> Key Benefits</h2>
          <ul className="mt-4 divide-y divide-[#f3e7c8] text-sm">
            {["Spend only within a limit a provider has approved.", "Choose from repayment options when a provider publishes them.", "Buy Later will be offered only on eligible products.", "Fees, interest and the schedule are shown before you confirm.", "Payments go through the provider’s approved method, not a card stored by KRACS."].map((line) => (
              <li key={line} className="flex gap-3 py-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-[#c48a00]"><Check size={14} /></span><span className="pt-1">{line}</span></li>
            ))}
          </ul>
        </article>
        <article className="rounded-[28px] bg-white p-6 shadow-[0_8px_24px_rgba(0,0,0,0.04)]">
          <h2 className="font-black">Frequently Asked Questions</h2>
          <div className="mt-2 divide-y divide-[#f3f3f3]">
            {visible.map(([question, answer], index) => {
              const active = open === index;
              return (
                <div key={question}>
                  <button type="button" aria-expanded={active} onClick={() => setOpen(active ? -1 : index)} className="flex min-h-11 w-full items-center justify-between gap-3 py-3 text-left text-sm font-semibold">
                    {question}
                    <ChevronDown size={16} className={`shrink-0 transition ${active ? "rotate-180" : ""}`} />
                  </button>
                  <AnimatePresence initial={false}>
                    {active ? (
                      <motion.p initial={reduce ? undefined : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={reduce ? undefined : { height: 0, opacity: 0 }} className="overflow-hidden text-sm leading-6 text-[#666]">
                        <span className="block pb-3">{answer}</span>
                      </motion.p>
                    ) : null}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
          <button type="button" onClick={() => setShowAll((value) => !value)} className="mt-2 text-sm font-bold text-[#c48a00]">{showAll ? "Show fewer" : "View All FAQs →"}</button>
        </article>
      </section>

      <section className="grid items-center gap-4 overflow-hidden rounded-[28px] bg-[linear-gradient(100deg,#ffe08a,#fff6cc)] p-5 sm:grid-cols-[120px_1fr_auto] sm:p-6">
        <img src="/buy-later/bags.jpg" alt="" className="mx-auto h-24 w-24 rounded-2xl object-cover sm:h-28 sm:w-28" />
        <div>
          <h2 className="text-2xl font-black sm:text-3xl">Activate Buy Later Today!</h2>
          <p className="mt-1 text-sm leading-6 text-[#4d4330]">Shop your favourite products now and pay later with flexible options on KRACS.</p>
        </div>
        <motion.button type="button" onClick={() => scrollTo("activate-buy-later")} whileHover={hover} whileTap={tap} className="rounded-full bg-[#1a1a1a] px-5 py-3 text-sm font-bold text-white">Activate Now →</motion.button>
      </section>
    </div>
  );
}
