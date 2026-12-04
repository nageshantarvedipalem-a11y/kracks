"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import {
  BadgeCheck,
  BarChart3,
  Check,
  ChevronDown,
  Coins,
  Copy,
  Facebook,
  Gift,
  Infinity as InfinityIcon,
  Link2,
  Share2,
  ShoppingCart,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { api } from "@/lib/api";

interface Programme {
  configured: boolean;
  enabled: boolean;
  referrerPoints: number | null;
  welcomePoints: number | null;
  pointValuePaise: number | null;
  expiryDays: number | null;
  limit: number | null;
  shareMessage: string;
}

interface Summary {
  code: string | null;
  friends: number;
  successful: number;
  pointsEarned: number;
  history: Array<{ id: string; name: string; createdAt: string; status: "PENDING" | "REWARDED" }>;
}

function money(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100);
}

export function ReferView() {
  const reduce = useReducedMotion();
  const [programme, setProgramme] = useState<Programme | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [guest, setGuest] = useState(false);
  const [copied, setCopied] = useState("");
  const [open, setOpen] = useState(0);
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "REWARDED">("ALL");
  const [showHistory, setShowHistory] = useState(false);
  const [showAllFaqs, setShowAllFaqs] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    api<Programme>("/referrals/programme").then(setProgramme).catch(() => setProgramme(null));
    api<Summary>("/referrals/me").then(setSummary).catch(() => setGuest(true));
  }, []);

  const link = summary?.code && origin ? `${origin}/ref/${summary.code}` : "";
  const message = programme?.shareMessage || "Join KRACS with my referral link.";
  const shareText = `${message} ${link}`.trim();
  const rise = reduce ? {} : { initial: { opacity: 0, y: 12 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true } };
  const both = programme?.referrerPoints != null && programme.welcomePoints != null
    ? `You get ${programme.referrerPoints} reward points and your friend gets ${programme.welcomePoints}.`
    : "Referral amounts have not been published yet.";

  function copyLink() {
    if (!link) return;
    const field = document.querySelector<HTMLInputElement>("#referral-url");
    field?.focus();
    field?.select();
    let copiedOk = false;
    try {
      copiedOk = document.execCommand("copy");
    } catch {
      copiedOk = false;
    }
    if (!copiedOk) void navigator.clipboard?.writeText(link).then(() => setCopied("Link copied.")).catch(() => undefined);
    setCopied(copiedOk ? "Link copied." : "Link selected. Press Ctrl+C to copy.");
    window.setTimeout(() => setCopied(""), 2200);
  }

  async function nativeShare() {
    if (!link) return;
    if (navigator.share) await navigator.share({ title: "KRACS", text: message, url: link });
    else await copyLink();
  }

  const history = (summary?.history ?? []).filter((row) => filter === "ALL" || row.status === filter);
  const valuePaise = summary && programme?.pointValuePaise ? summary.pointsEarned * programme.pointValuePaise : null;

  const faqs = [
    ["How do I refer a friend on KRACS?", "Sign in, copy your referral link, and send it to a friend. They need to create a new KRACS account from that link."],
    ["When will I get my reward points?", "Points are added when your friend's first order is delivered. An order that is cancelled before delivery does not qualify."],
    ["What is the reward for me and my friend?", both],
    ["Is there a limit on referrals?", programme?.limit ? `The published limit is ${programme.limit} referrals.` : "No referral limit is configured."],
    ["Can I refer someone who already has a KRACS account?", "No. A referral is recorded only when a new account is created from your link. An existing account cannot be attached later, and you cannot refer yourself."],
    ["What happens if my friend cancels their order?", "If the order is cancelled before delivery, no referral points are added. If a delivered order that earned the referral is refunded, those points are removed from the available balance and the referral can qualify again on a later delivered order."],
    ["Why is my referral reward still pending?", "The friend has joined, but their first order has not been delivered yet. Pending referrals stay pending until that delivery."],
  ] as const;
  const visibleFaqs = showAllFaqs ? faqs : faqs.slice(0, 4);

  return (
    <div className="market mx-auto max-w-[1180px] space-y-8 px-4 py-6">
      <motion.section {...rise} className="overflow-hidden rounded-[28px] bg-[linear-gradient(100deg,#fff6d4_0%,#ffe9a3_100%)]">
        <div className="grid items-center gap-4 p-5 sm:p-7 lg:grid-cols-[0.9fr_1fr_150px] lg:p-8">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#8a6500]"><Users size={14} /> KRACS Refer & Earn</p>
            <h1 className="mt-4 max-w-xl text-[2rem] font-black leading-[1.08] tracking-tight text-[#1a1a1a] sm:text-5xl">
              Refer KRACS to Your Friends & Earn <span className="bg-[#ffe14a] px-1">Reward Points!</span>
            </h1>
            <p className="mt-4 max-w-md text-sm leading-6 text-[#5c5344] sm:text-base">Invite your friends to shop on KRACS and get rewarded when they place their first order.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <motion.a href="#referral-link" whileHover={reduce ? undefined : { scale: 1.03 }} whileTap={reduce ? undefined : { scale: 0.98 }} className="rounded-full bg-[#f6b423] px-5 py-3 text-sm font-bold text-[#1a1a1a]">Refer Now →</motion.a>
              <motion.a href="#how-refer-works" whileHover={reduce ? undefined : { scale: 1.03 }} whileTap={reduce ? undefined : { scale: 0.98 }} className="rounded-full border border-[#ead9a4] bg-white px-5 py-3 text-sm font-bold">How It Works</motion.a>
            </div>
          </div>
          <div className="relative min-h-[240px] sm:min-h-[300px]">
            <img src="/refer/hero.jpg" alt="Two friends sharing KRACS on a phone" className="absolute inset-0 h-full w-full rounded-[24px] object-cover object-[78%_center]" />
          </div>
          <div className="grid grid-cols-2 gap-2 lg:grid lg:grid-cols-1">
            <motion.article animate={reduce ? undefined : { y: [0, -6, 0] }} transition={reduce ? undefined : { duration: 4.5, repeat: Infinity, ease: "easeInOut" }} className="rounded-2xl bg-white p-3 shadow-sm">
              <p className="text-[11px] font-semibold text-[#888]">You Earn</p>
              <p className="text-2xl font-black leading-none">{programme?.referrerPoints ?? "—"}</p>
              <p className="mt-1 text-[11px] font-semibold text-[#8a6500]">Reward Points</p>
            </motion.article>
            <article className="rounded-2xl bg-[#fff8e4] p-3 shadow-sm">
              <p className="text-[11px] font-semibold text-[#888]">Your Friend Gets</p>
              <p className="text-2xl font-black leading-none">{programme?.welcomePoints ?? "—"}</p>
              <p className="mt-1 text-[11px] font-semibold text-[#8a6500]">Welcome Reward</p>
            </article>
          </div>
        </div>
      </motion.section>

      <section>
        <h2 className="text-center text-2xl font-black sm:text-left"><Sparkles className="mr-2 inline text-[#e0a100]" size={18} />Why Refer & Earn on KRACS?</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_1.25fr]">
          {[
            { icon: Coins, tone: "bg-[#fff8e4]", title: "Earn Rewards", body: "for Every Referral" },
            { icon: BadgeCheck, tone: "bg-[#f6f1ff]", title: "Your Friends Get", body: "Welcome Benefits" },
            { icon: InfinityIcon, tone: "bg-[#fff8e4]", title: "No Limit", body: programme?.limit ? `${programme.limit} referral cap` : "on Referrals" },
            { icon: Zap, tone: "bg-[#fff8e4]", title: "Easy, Fast", body: "and Transparent" },
          ].map((item, index) => (
            <motion.article key={item.title} {...rise} transition={{ delay: reduce ? 0 : index * 0.06 }} whileHover={reduce ? undefined : { y: -4 }} className={`rounded-[22px] p-4 text-center ${item.tone}`}>
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-white text-[#e0a100]"><item.icon size={18} /></span>
              <h3 className="mt-3 text-sm font-black leading-5">{item.title}</h3>
              <p className="text-sm text-[#666]">{item.body}</p>
            </motion.article>
          ))}
          <motion.article {...rise} whileHover={reduce ? undefined : { y: -4 }} className="relative flex min-h-[148px] items-end overflow-hidden rounded-[22px] bg-[linear-gradient(120deg,#6d28d9,#8b5cf6)] p-4 text-white sm:col-span-2 lg:col-span-1">
            <img src="/refer/gift.jpg" alt="" className="absolute inset-y-0 right-0 h-full w-1/2 object-cover opacity-90" />
            <h3 className="relative max-w-[9rem] text-xl font-black leading-tight">Invite More Earn More!</h3>
          </motion.article>
        </div>
      </section>

      <section id="how-refer-works" className="scroll-mt-24">
        <h2 className="text-center text-2xl font-black">How Refer & Earn Works?</h2>
        <ol className="mt-6 grid gap-6 md:grid-cols-3">
          {[
            [Share2, "1. Share Your Link", "Invite your friends using your unique referral link."],
            [ShoppingCart, "2. Friend Shops", "Your friend signs up and places their first order."],
            [Gift, "3. You Both Earn", both],
          ].map(([Icon, title, body], index) => (
            <motion.li key={String(title)} {...rise} transition={{ delay: reduce ? 0 : index * 0.08 }} className="relative px-2 text-center">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#fff4cc] text-[#c48a00]"><Icon size={24} /></span>
              <h3 className="mt-3 font-black">{String(title)}</h3>
              <p className="mx-auto mt-1 max-w-[16rem] text-sm leading-6 text-[#666]">{String(body)}</p>
              {index < 2 ? <span className="absolute -right-1 top-5 hidden text-2xl font-black text-[#f6b423] md:block" aria-hidden>›</span> : null}
            </motion.li>
          ))}
        </ol>
      </section>

      <section id="referral-link" className="scroll-mt-24 rounded-[28px] bg-[#fff8df] p-4 sm:p-5">
        <div className="grid items-center gap-4 lg:grid-cols-[1.35fr_auto_0.8fr]">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-black"><Link2 size={16} className="text-[#e0a100]" /> Your Referral Link</h2>
            {link ? (
              <div className="mt-3 flex items-center gap-2 rounded-full border border-[#f0e2b8] bg-white px-4 py-2">
                <input id="referral-url" readOnly value={link} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
                <button type="button" onClick={copyLink} aria-label="Copy referral link" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#666] hover:bg-[#fff4cc]"><Copy size={16} /></button>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-sm">
                <p>Sign in to get a personal referral link.</p>
                <Link href="/login" className="rounded-full bg-[#f6b423] px-4 py-2 text-sm font-bold">Login to Refer</Link>
              </div>
            )}
            {copied ? <p className="mt-2 text-sm font-semibold text-[#067647]" role="status">{copied}</p> : null}
          </div>
          <div className="hidden h-14 w-px bg-[#f0e2b8] lg:block" />
          <div>
            <h2 className="text-sm font-black">Share via</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <ShareButton href={link ? `https://wa.me/?text=${encodeURIComponent(shareText)}` : ""} label="WhatsApp" className="bg-[#25D366]">W</ShareButton>
              <ShareButton href={link ? `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(message)}` : ""} label="Telegram" className="bg-[#2AABEE]">T</ShareButton>
              <ShareButton href={link ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}` : ""} label="Facebook" className="bg-[#1877F2]"><Facebook size={16} /></ShareButton>
              <ShareButton href={link ? `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}` : ""} label="X" className="bg-black">X</ShareButton>
              <button type="button" onClick={nativeShare} disabled={!link} aria-label="Share or copy link" className="grid h-10 w-10 place-items-center rounded-full border border-[#eee] bg-white disabled:opacity-40"><Copy size={16} /></button>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-2xl font-black"><BarChart3 size={18} className="text-[#e0a100]" /> Your Referral Summary</h2>
          {summary ? <button type="button" onClick={() => setShowHistory(true)} className="rounded-full border border-[#eee] bg-white px-4 py-2 text-sm font-bold">View Full History →</button> : null}
        </div>
        {summary ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Users, tone: "bg-[#fff8e4]", value: String(summary.friends), label: "Friends Referred" },
              { icon: ShoppingCart, tone: "bg-[#f6f1ff]", value: String(summary.successful), label: "Successful Orders" },
              { icon: Coins, tone: "bg-[#eefbf3]", value: String(summary.pointsEarned), label: "Reward Points Earned" },
              { icon: Gift, tone: "bg-[#fff0f4]", value: valuePaise === null ? "—" : money(valuePaise), label: "Points Value" },
            ].map((item) => (
              <motion.article key={item.label} whileHover={reduce ? undefined : { y: -3 }} className={`flex items-center gap-3 rounded-[22px] px-4 py-4 ${item.tone}`}>
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/80 text-[#e0a100]"><item.icon size={18} /></span>
                <span>
                  <span className="block text-2xl font-black leading-none">{item.value}</span>
                  <span className="mt-1 block text-xs font-semibold text-[#555]">{item.label}</span>
                </span>
              </motion.article>
            ))}
          </div>
        ) : (
          <div className="rounded-[24px] bg-[#fffaf0] p-5 text-sm">
            {guest ? "Sign in to see how many friends have joined with your link." : "Checking your referrals…"}
          </div>
        )}
      </section>

      {showHistory && summary ? (
        <section id="referral-history" className="rounded-[28px] bg-white p-5 shadow-[0_8px_24px_rgba(0,0,0,0.04)]">
          <h2 className="text-xl font-black">Referral History</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["ALL", "PENDING", "REWARDED"] as const).map((item) => (
              <button key={item} type="button" onClick={() => setFilter(item)} className={`rounded-full px-3 py-1 text-xs font-bold ${filter === item ? "bg-[#1a1a1a] text-white" : "bg-[#f6f6f6]"}`}>{item === "ALL" ? "All" : item === "PENDING" ? "Pending" : "Rewarded"}</button>
            ))}
          </div>
          <p className="mt-2 text-xs text-[#888]">Expired referrals are not tracked because no expiry period is configured.</p>
          {history.length === 0 ? <p className="mt-4 text-sm text-[#666]">No referrals in this view.</p> : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="text-xs uppercase text-[#888]"><tr><th className="py-2">Friend</th><th>Joined</th><th>Status</th><th>Reward</th></tr></thead>
                <tbody>
                  {history.map((row) => (
                    <tr key={row.id} className="border-t border-[#f4f4f4]">
                      <td className="py-3">{row.name}</td>
                      <td>{new Date(row.createdAt).toLocaleDateString("en-IN")}</td>
                      <td>{row.status === "REWARDED" ? "First order delivered" : "Waiting for first delivery"}</td>
                      <td>{row.status === "REWARDED" ? "Credited" : "Pending"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-[28px] border border-[#e7f6ea] bg-[#f4fff7] p-6">
          <h2 className="flex items-center gap-2 font-black"><span className="grid h-8 w-8 place-items-center rounded-lg bg-white text-[#16a34a]"><Check size={16} /></span> Referral Terms</h2>
          <ul className="mt-4 space-y-2.5 text-sm leading-6 text-[#3d4a40]">
            {[
              "Reward points are credited after your friend's first delivered order.",
              both,
              programme?.limit ? `The published limit is ${programme.limit} referrals.` : "No limit is configured.",
              "A different welcome amount applies only when an admin publishes one.",
              "Misuse or fake referrals may lead to account restriction.",
            ].map((line) => (
              <li key={line} className="flex gap-2"><Check size={16} className="mt-1 shrink-0 text-[#16a34a]" /> {line}</li>
            ))}
          </ul>
        </article>
        <article className="rounded-[28px] border border-[#f3f3f3] bg-white p-6">
          <h2 className="font-black">Frequently Asked Questions</h2>
          <div className="mt-2 divide-y divide-[#f3f3f3]">
            {visibleFaqs.map(([question, answer], index) => {
              const active = open === index;
              return (
                <div key={question}>
                  <button type="button" aria-expanded={active} onClick={() => setOpen(active ? -1 : index)} className="flex w-full items-center justify-between gap-3 py-3 text-left text-sm font-semibold">
                    {question}
                    <ChevronDown size={16} className={`shrink-0 transition ${active ? "rotate-180" : ""}`} />
                  </button>
                  {active ? <motion.p initial={reduce ? undefined : { opacity: 0 }} animate={{ opacity: 1 }} className="pb-3 text-sm leading-6 text-[#666]">{answer}</motion.p> : null}
                </div>
              );
            })}
          </div>
          {faqs.length > 4 ? (
            <button type="button" onClick={() => setShowAllFaqs((value) => !value)} className="mt-2 text-sm font-bold text-[#c48a00]">{showAllFaqs ? "Show fewer" : "View All FAQs →"}</button>
          ) : null}
        </article>
      </section>

      <section className="grid items-center gap-4 overflow-hidden rounded-[28px] bg-[linear-gradient(100deg,#ffe08a,#fff6cc)] p-5 sm:grid-cols-[120px_1fr_auto] sm:p-6">
        <img src="/refer/gift.jpg" alt="" className="mx-auto h-24 w-24 rounded-2xl object-cover sm:h-28 sm:w-28" />
        <div>
          <h2 className="text-2xl font-black sm:text-3xl">Start Referring & Earning Today!</h2>
          <p className="mt-1 text-sm leading-6 text-[#4d4330]">Invite your friends, help them discover KRACS and get rewarded together.</p>
        </div>
        <motion.a href="#referral-link" whileHover={reduce ? undefined : { scale: 1.03 }} whileTap={reduce ? undefined : { scale: 0.98 }} className="inline-flex justify-center rounded-full bg-[#1a1a1a] px-5 py-3 text-sm font-bold text-white">Refer Now →</motion.a>
      </section>
    </div>
  );
}

function ShareButton({ href, label, className, children }: { href: string; label: string; className: string; children: ReactNode }) {
  if (!href) return <span aria-label={label} className={`grid h-10 w-10 place-items-center rounded-full text-white opacity-40 ${className}`}>{children}</span>;
  return <a href={href} target="_blank" rel="noreferrer" aria-label={label} className={`grid h-10 w-10 place-items-center rounded-full text-white ${className}`}>{children}</a>;
}
