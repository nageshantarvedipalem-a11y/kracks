"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  BadgePercent,
  ChevronDown,
  Clock3,
  Coins,
  Crown,
  Gift,
  ShoppingBag,
  Sparkles,
  Tag,
  UserRound,
  Users,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { api } from "@/lib/api";

interface Programme {
  configured: boolean;
  enabled: boolean;
  pointsPerHundredRupees: number | null;
  pointValuePaise: number | null;
  rewardCapBps: number | null;
  referralPoints: number | null;
  expiryDays: number | null;
  activeOffers: number;
}

interface Wallet {
  balance: number;
  earned: number;
  redeemed: number;
  redemptions: number;
  savingsPaise: number;
  history: Array<{ id: string; type: string; points: number; orderId: string | null; memo: string; createdAt: string }>;
}

function money(paise: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100);
}

function earnLine(programme: Programme | null) {
  if (!programme?.configured || programme.pointsPerHundredRupees === null) return "Earning rates have not been published yet.";
  const points = programme.pointsPerHundredRupees;
  return `${points} point${points === 1 ? "" : "s"} for every ₹100 of a delivered seller order.`;
}

function redeemLine(programme: Programme | null) {
  if (!programme?.configured || programme.pointValuePaise === null) return "Redemption rates have not been published yet.";
  const cap = programme.rewardCapBps === null ? "" : ` A redemption cannot exceed ${programme.rewardCapBps / 100}% of the order after other discounts.`;
  return `1 point is worth ${money(programme.pointValuePaise)} at checkout.${cap}`;
}

export function RewardsView() {
  const reduce = useReducedMotion();
  const [programme, setProgramme] = useState<Programme | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [account, setAccount] = useState<"loading" | "guest" | "member">("loading");
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(0);

  useEffect(() => {
    api<Programme>("/rewards/programme")
      .then(setProgramme)
      .catch(() => setProgramme(null))
      .finally(() => setReady(true));
    api<Wallet>("/rewards/wallet")
      .then((data) => {
        setWallet(data);
        setAccount("member");
      })
      .catch(() => setAccount("guest"));
  }, []);

  const faqs = [
    ["How do I earn reward points?", `${earnLine(programme)} Points are added when the seller marks the order delivered. Cancelled, unpaid and failed orders do not earn points.`],
    ["How can I redeem my reward points?", `${redeemLine(programme)} Choose how many points to use on the checkout page. The discount is calculated on the server.`],
    ["Are there any limits on using reward points?", programme?.rewardCapBps != null ? `Yes. Points can cover at most ${programme.rewardCapBps / 100}% of the payable amount after other discounts, and never more than your balance.` : "A redemption cap has not been published yet."],
    ["When do my reward points expire?", programme?.expiryDays ? `Earned points expire ${programme.expiryDays} days after they are added. Expired points are removed from the balance and kept in your history.` : "No expiry period is configured, so earned points stay on the account."],
    ["Can I earn points from multiple sellers?", "Yes. One checkout can include several sellers. Each delivered seller order earns points on its own subtotal."],
    ["What happens if I cancel an order?", "An order cancelled before delivery does not earn points. If you had already redeemed points on that order, those points are returned to your balance."],
    ["Will my reward points be reversed after a refund?", "Redeemed points used on a refunded order are restored. Points already earned on a delivered order are removed from the balance when that seller order is refunded, up to the points still available."],
  ] as const;

  const rise = reduce ? {} : { initial: { opacity: 0, y: 12 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-40px" }, transition: { duration: 0.4, ease: "easeOut" as const } };
  const tap = reduce ? undefined : { scale: 0.98 };
  const hover = reduce ? undefined : { scale: 1.02 };

  function scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  const glance = wallet
    ? [
        { icon: Coins, tone: "bg-[#fff6d8]", value: wallet.balance, money: false, label: "Reward Points", note: "Available to redeem" },
        { icon: Sparkles, tone: "bg-[#eefbf3]", value: wallet.savingsPaise, money: true, label: "Total Savings", note: "Discounts already applied" },
        { icon: Tag, tone: "bg-[#f4f7ff]", value: wallet.redemptions, money: false, label: "Rewards Used", note: `${wallet.redeemed} points redeemed` },
        { icon: Crown, tone: "bg-[#f7f0ff]", value: programme?.activeOffers ?? 0, money: false, label: "Exclusive Offers", note: "Live checkout coupons" },
      ]
    : [];

  return (
    <div className="market mx-auto max-w-[1180px] space-y-8 px-4 py-6">
      <motion.section
        initial={reduce ? undefined : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="overflow-hidden rounded-[28px] bg-[linear-gradient(100deg,#fff6d4_0%,#ffe9a3_100%)]"
      >
        <div className="grid items-center gap-6 p-5 sm:p-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8 lg:p-10">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#8a6500]"><Gift size={14} /> KRACS Rewards</p>
            <h1 className="mt-4 max-w-xl text-[2rem] font-black leading-[1.08] tracking-tight text-[#1a1a1a] sm:text-5xl">
              Shop • Earn • Redeem with <span className="box-decoration-clone bg-[#ffe14a] px-1">KRACS Rewards</span>
            </h1>
            <p className="mt-4 max-w-lg text-sm leading-6 text-[#5c5344] sm:text-base">Get rewarded for every purchase, unlock exclusive offers and save more on your next order.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <motion.div whileHover={hover} whileTap={tap}>
                <Link href="/" className="inline-flex rounded-full bg-[#f6b423] px-5 py-3 text-sm font-bold text-[#1a1a1a]">Start Earning Now →</Link>
              </motion.div>
              <motion.button type="button" onClick={() => scrollTo("how-rewards-work")} whileHover={hover} whileTap={tap} className="rounded-full border border-[#ead9a4] bg-white px-5 py-3 text-sm font-bold">
                How It Works
              </motion.button>
            </div>
          </div>
          <div className="relative mx-auto h-[250px] w-full max-w-md sm:h-[320px]">
            <motion.img
              src="/rewards/gift.jpg"
              alt="Yellow gift box and gold reward coins"
              className="h-full w-full object-contain mix-blend-multiply"
              animate={reduce ? undefined : { y: [0, -8, 0] }}
              transition={reduce ? undefined : { duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden justify-between gap-2 lg:flex">
              {[
                [Coins, "Earn Reward Points"],
                [BadgePercent, "Redeem for Discounts"],
                [Crown, "Exclusive Offers"],
              ].map(([Icon, label], index) => (
                <motion.p
                  key={String(label)}
                  animate={reduce ? undefined : { y: [0, index === 1 ? 5 : -5, 0] }}
                  transition={reduce ? undefined : { duration: 4.8, repeat: Infinity, ease: "easeInOut", delay: index * 0.3 }}
                  className="flex items-center gap-1.5 rounded-2xl bg-white px-3 py-2 text-[11px] font-bold shadow-[0_8px_20px_rgba(80,50,0,0.08)]"
                >
                  <Icon size={14} className="text-[#e0a100]" /> {String(label)}
                </motion.p>
              ))}
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-3 lg:hidden">
            {[
              [Coins, "Earn Reward Points"],
              [BadgePercent, "Redeem for Discounts"],
              [Crown, "Exclusive Offers"],
            ].map(([Icon, label]) => (
              <p key={String(label)} className="flex items-center justify-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-xs font-bold shadow-sm">
                <Icon size={15} className="text-[#e0a100]" /> {String(label)}
              </p>
            ))}
          </div>
        </div>
      </motion.section>

      <section id="reward-dashboard" className="scroll-mt-24">
        <div className="mb-4 flex items-end justify-between gap-3">
          <h2 className="text-2xl font-black">Your Rewards at a Glance</h2>
          {account === "member" ? (
            <button type="button" onClick={() => scrollTo("reward-history")} className="text-sm font-bold text-[#8a6500]">Go to My Rewards →</button>
          ) : null}
        </div>
        {account === "loading" ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-hidden>
            {[0, 1, 2, 3].map((item) => <div key={item} className="h-36 animate-pulse rounded-[24px] bg-[#f6f3ea]" />)}
          </div>
        ) : null}
        {account === "member" && wallet ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {glance.map((card, index) => (
              <motion.article
                key={card.label}
                {...rise}
                transition={{ delay: reduce ? 0 : index * 0.06, duration: 0.4 }}
                whileHover={reduce ? undefined : { y: -4 }}
                className={`rounded-[24px] p-5 ${card.tone}`}
              >
                <span className="grid h-10 w-10 place-items-center rounded-full bg-white text-[#c48a00]"><card.icon size={18} /></span>
                <p className="mt-4 text-3xl font-black leading-none">
                  {card.money ? <CountMoney paise={card.value} /> : <CountUp value={card.value} />}
                </p>
                <p className="mt-2 text-sm font-bold">{card.label}</p>
                <p className="mt-1 text-xs text-[#666]">{card.note}</p>
              </motion.article>
            ))}
          </div>
        ) : null}
        {account === "guest" ? (
          <div className="rounded-[28px] border border-[#f3e7c3] bg-[#fffaf0] p-6 sm:flex sm:items-center sm:justify-between">
            <div>
              <h3 className="text-xl font-black">Sign in to see your points</h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#666]">Balances, savings and reward history stay on your account. This page will not show a sample balance.</p>
            </div>
            <Link href="/login" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-[#f6b423] px-5 py-3 text-sm font-bold sm:mt-0">Login to View Rewards</Link>
          </div>
        ) : null}
      </section>

      <section id="how-rewards-work" className="scroll-mt-24">
        <h2 className="text-center text-2xl font-black">How KRACS Rewards Work</h2>
        <ol className="mt-6 grid gap-6 md:grid-cols-4">
          {[
            [ShoppingBag, "1. Shop", "Buy your favourite products from any eligible seller."],
            [Coins, "2. Earn", "Get reward points on every eligible purchase."],
            [BadgePercent, "3. Redeem", "Use your points for discounts at checkout."],
            [Sparkles, "4. Save More", "Enjoy extra offers and member-only rewards when they are published."],
          ].map(([Icon, title, body], index) => (
            <motion.li key={String(title)} {...rise} transition={{ delay: reduce ? 0 : index * 0.08, duration: 0.4 }} className="relative px-2 text-center">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#fff4cc] text-[#c48a00]"><Icon size={22} /></span>
              <h3 className="mt-3 font-black">{String(title)}</h3>
              <p className="mx-auto mt-1 max-w-[16rem] text-sm leading-6 text-[#666]">{String(body)}</p>
              {index < 3 ? <span className="absolute -right-1 top-5 hidden text-2xl font-black text-[#f6b423] md:block" aria-hidden>›</span> : null}
            </motion.li>
          ))}
        </ol>
      </section>

      <motion.section {...rise} className="grid items-center gap-5 overflow-hidden rounded-[28px] bg-[linear-gradient(110deg,#5b21b6,#7c3aed)] p-6 text-white sm:grid-cols-[1fr_220px] sm:p-8">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-[0.12em]"><Crown size={14} /> Members</p>
          <h2 className="mt-3 text-3xl font-black">Exclusive Member Offers</h2>
          <p className="mt-2 max-w-lg text-sm leading-6 text-white/85">
            {!ready
              ? "Checking published offers…"
              : programme && programme.activeOffers > 0
                ? `${programme.activeOffers} checkout coupon${programme.activeOffers === 1 ? " is" : "s are"} live right now.`
                : "No member reward campaign is published right now. You can still browse the deals that are live in the shop."}
          </p>
          <motion.div className="mt-5 inline-flex" whileHover={hover} whileTap={tap}>
            <Link href="/deals" className="inline-flex min-h-11 items-center rounded-full bg-white px-5 py-3 text-sm font-bold text-[#4c1d95]">Explore Offers</Link>
          </motion.div>
        </div>
        <img src="/rewards/voucher.jpg" alt="Membership gift voucher" className="mx-auto h-36 w-full max-w-[220px] rounded-2xl object-cover sm:h-40" />
      </motion.section>

      <section>
        <h2 className="text-2xl font-black">More Ways to Earn</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {[
            [ShoppingBag, "bg-[#fff8e4]", "Eligible purchases", ready ? earnLine(programme) : "Loading the published rate…", programme?.configured ? "Configured" : ready ? "Not configured" : ""] as const,
            [Users, "bg-[#f6f1ff]", "Refer friends", programme?.referralPoints ? `You and your friend each receive ${programme.referralPoints} points after their first delivered order.` : ready ? "Referral points have not been published." : "Loading…", programme?.referralPoints ? `${programme.referralPoints} points` : ready ? "Not configured" : ""] as const,
            [UserRound, "bg-[#fff8e4]", "Complete your profile", "A finished profile keeps orders and rewards on the right account. Profile completion does not award points.", "No points configured"] as const,
            [Sparkles, "bg-[#eefbf3]", "Special campaigns", "Campaign bonuses appear here only after an admin publishes them.", "None published"] as const,
            [Gift, "bg-[#fff1f4]", "Promotional activities", "Approved promotions can add bonus points. None are active.", "None active"] as const,
          ].map(([Icon, tone, title, body, detail], index) => (
            <motion.article key={String(title)} {...rise} transition={{ delay: reduce ? 0 : index * 0.05, duration: 0.4 }} whileHover={reduce ? undefined : { y: -3 }} className={`rounded-[22px] p-5 sm:col-span-1 lg:col-span-2 ${index > 2 ? "lg:col-span-3" : ""} ${tone}`}>
              <span className="grid h-10 w-10 place-items-center rounded-full bg-white text-[#e0a100]"><Icon size={18} /></span>
              <h3 className="mt-3 font-black">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#666]">{body}</p>
              {detail ? <p className="mt-3 text-xs font-bold uppercase tracking-wide text-[#8a6500]">{detail}</p> : null}
            </motion.article>
          ))}
        </div>
      </section>

      <section className="rounded-[28px] bg-[#fffaf0] p-6">
        <h2 className="text-2xl font-black">Earning and Redemption Rules</h2>
        {!ready ? <p className="mt-3 text-sm text-[#777]">Loading the published rules…</p> : null}
        {ready && !programme?.configured ? <p className="mt-3 text-sm text-[#666]">Reward rules have not been configured yet. Totals on this page stay blank until an admin publishes them.</p> : null}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Earn Points", !ready ? "Loading…" : programme?.enabled === false ? "The rewards programme is turned off." : earnLine(programme)],
            ["Redeem Points", !ready ? "Loading…" : redeemLine(programme)],
            ["Validity", !ready ? "Loading…" : programme?.expiryDays ? `${programme.expiryDays} days from the day the points are earned.` : "No expiry period is configured."],
            ["Eligible Orders", "Delivered seller orders. No category exclusion, seller exclusion, or minimum order amount is configured."],
          ].map(([title, body]) => (
            <article key={title} className="rounded-2xl bg-white p-4">
              <h3 className="font-black">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#666]">{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="rounded-[28px] bg-white p-6 shadow-[0_8px_24px_rgba(0,0,0,0.04)]">
        <h2 className="text-2xl font-black">Rewards FAQ</h2>
        <div className="mt-2 divide-y divide-[#f3f3f3]">
          {faqs.map(([question, answer], index) => {
            const active = open === index;
            return (
              <div key={question}>
                <button type="button" aria-expanded={active} onClick={() => setOpen(active ? -1 : index)} className="flex min-h-11 w-full items-center justify-between gap-3 py-3 text-left text-sm font-semibold">
                  {question}
                  <ChevronDown size={16} className={`shrink-0 transition ${active ? "rotate-180" : ""}`} />
                </button>
                <AnimatePresence initial={false}>
                  {active ? (
                    <motion.p
                      key="answer"
                      initial={reduce ? undefined : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reduce ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.22 }}
                      className="overflow-hidden text-sm leading-6 text-[#666]"
                    >
                      <span className="block pb-3">{answer}</span>
                    </motion.p>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {account === "member" && wallet ? (
        <section id="reward-history" className="scroll-mt-24 rounded-[28px] bg-white p-5 shadow-[0_8px_24px_rgba(0,0,0,0.04)] sm:p-6">
          <h2 className="text-2xl font-black">Reward History</h2>
          <p className="mt-1 text-sm text-[#666]">{wallet.earned} earned · {wallet.redeemed} redeemed · balance {wallet.balance}</p>
          {wallet.history.length === 0 ? <p className="mt-4 text-sm text-[#666]">No reward transactions yet. Points appear after a delivered order.</p> : (
            <ul className="mt-4 divide-y divide-[#f4f4f4]">
              {wallet.history.map((row) => (
                <li key={row.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold">{describe(row.memo)}</p>
                    <p className="mt-0.5 text-xs text-[#888]">
                      {new Date(row.createdAt).toLocaleDateString("en-IN")} · {row.type}
                      {row.orderId ? ` · Order ${row.orderId.slice(0, 8)}` : ""}
                    </p>
                  </div>
                  <p className={`shrink-0 font-black ${row.points < 0 ? "text-[#b42318]" : "text-[#067647]"}`}>{row.points > 0 ? `+${row.points}` : row.points}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <section className="grid items-center gap-4 overflow-hidden rounded-[28px] bg-[linear-gradient(100deg,#ffe08a,#fff6cc)] p-5 sm:grid-cols-[112px_1fr_auto] sm:p-6">
        <motion.img
          src="/rewards/gift.jpg"
          alt=""
          className="mx-auto h-24 w-24 rounded-2xl object-cover sm:h-28 sm:w-28"
          animate={reduce ? undefined : { y: [0, -4, 0] }}
          transition={reduce ? undefined : { duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
        />
        <div>
          <h2 className="text-2xl font-black sm:text-3xl">Start Earning Rewards Today!</h2>
          <p className="mt-1 text-sm leading-6 text-[#4d4330]">Shop, collect reward points and enjoy bigger savings on KRACS.</p>
        </div>
        <motion.div whileHover={hover} whileTap={tap}>
          <Link href="/" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#1a1a1a] px-5 py-3 text-sm font-bold text-white"><ShoppingBag size={16} /> Shop & Earn Now</Link>
        </motion.div>
      </section>
      <p className="flex items-center gap-2 text-xs text-[#888]"><Clock3 size={14} /> Points, discounts and history on this page come from your KRACS account and the published reward settings.</p>
    </div>
  );
}

function CountUp({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      setShown(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 700);
      setShown(Math.round(value * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduce]);
  return <>{shown}</>;
}

function CountMoney({ paise }: { paise: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? paise : 0);
  useEffect(() => {
    if (reduce) {
      setShown(paise);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 700);
      setShown(Math.round(paise * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paise, reduce]);
  return <>{money(shown)}</>;
}

function describe(memo: string) {
  if (memo.startsWith("delivery:")) return "Earned on delivery";
  if (memo.startsWith("clawback:")) return "Removed after refund";
  if (memo.startsWith("expired:")) return "Expired";
  if (memo.startsWith("referral-")) return "Referral reward";
  if (memo === "Referral reward") return "Referral reward";
  if (memo === "Redeemed at checkout") return "Redeemed at checkout";
  if (memo === "Reservation expired") return "Returned after an unpaid order expired";
  return memo || "Reward transaction";
}
