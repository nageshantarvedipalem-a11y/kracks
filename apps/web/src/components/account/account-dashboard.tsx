"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FileText, Gift, Lock, LogOut, MapPin, Package, Shield } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { formatPhone } from "@/components/account/account-menu";
import { PhoneAuth } from "@/components/auth/phone-auth";
import { api } from "@/lib/api";
import { inr, titleCase } from "@/lib/format";
import { markSignedIn } from "@/lib/shopping";

type Tab = "orders" | "addresses" | "prescriptions" | "gifts" | "privacy";

interface Address {
  id: string;
  label: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  isDefault: boolean;
}

interface Account {
  user: { name: string; email: string | null; phone: string | null; language?: string };
  customer: { language: string; addresses: Address[] } | null;
}

interface OrderItem {
  title: string;
  quantity: number;
  variant?: { product?: { images?: Array<{ url: string }> } };
}

interface OrderRow {
  id: string;
  number: string;
  status: string;
  paymentMethod: string;
  grandTotalPaise: number;
  createdAt: string;
  payments: Array<{ status: string }>;
  sellerOrders: Array<{ status: string; items: OrderItem[] }>;
}

const tabs: Array<{ id: Tab; label: string; icon: typeof Package }> = [
  { id: "addresses", label: "My Addresses", icon: MapPin },
  { id: "orders", label: "My Orders", icon: Package },
  { id: "prescriptions", label: "My Prescriptions", icon: FileText },
  { id: "gifts", label: "E-Gift Cards", icon: Gift },
  { id: "privacy", label: "Account Privacy", icon: Shield },
];

const emptyAddress = { label: "Home", line1: "", line2: "", city: "", state: "", pincode: "", phone: "", isDefault: false };

export function AccountDashboard() {
  const reduce = useReducedMotion();
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get("tab");
  const tab: Tab = tabs.some((item) => item.id === requested) ? (requested as Tab) : "orders";
  const [account, setAccount] = useState<Account | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [pending, setPending] = useState(false);

  function load() {
    setError("");
    Promise.all([api<Account>("/account"), api<OrderRow[]>("/orders")])
      .then(([profile, rows]) => {
        setNeedsLogin(false);
        setAccount(profile);
        setOrders(rows);
      })
      .catch((caught) => {
        // Not signed in is the ordinary case here, not an error: show the sign-in form itself.
        const status = caught && typeof caught === "object" && "status" in caught ? Number(caught.status) : 0;
        if (status === 401 || status === 403 || status === 404) {
          setNeedsLogin(true);
          return;
        }
        setError(caught instanceof Error ? caught.message : "Your account could not be loaded.");
      });
  }

  useEffect(load, []);

  function select(next: Tab) {
    router.replace(next === "orders" ? "/account" : `/account?tab=${next}`, { scroll: false });
  }

  async function logout() {
    setPending(true);
    try {
      await api("/auth/logout", { method: "POST" });
      window.location.href = "/";
    } catch {
      setPending(false);
    }
  }

  if (needsLogin) {
    return (
      <div className="grid gap-6 lg:grid-cols-[1fr_minmax(0,460px)] lg:items-start">
        <section className="rounded-3xl bg-gradient-to-br from-[#0b1a45] to-[#23408f] p-8 text-white">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/15">
            <Lock size={22} />
          </span>
          <h1 className="mt-4 text-[28px] font-black leading-tight sm:text-[34px]">Sign in to your KRACS account</h1>
          <p className="mt-3 max-w-md text-sm leading-6 text-white/85">
            Enter your mobile number and we will send you a one-time code. No password to remember.
          </p>
          <ul className="mt-6 space-y-2.5 text-sm text-white/90">
            {[
              { icon: Package, text: "Track every order and its sellers" },
              { icon: MapPin, text: "Save delivery addresses for faster checkout" },
              { icon: Gift, text: "Use your rewards, coupons and gift cards" },
            ].map((row) => (
              <li key={row.text} className="flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#ffd23f] text-[#0b1a45]">
                  <row.icon size={16} />
                </span>
                {row.text}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-xs text-white/70">
            Seller or staff?{" "}
            <Link href="/login?next=/seller" className="font-bold underline">
              Sign in with email
            </Link>
          </p>
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-[0_18px_50px_rgba(80,60,0,0.08)] sm:p-8">
          <h2 className="text-xl font-black text-[#0b1a45]">Login or create your account</h2>
          <p className="mt-1 text-sm text-[#5b6478]">It takes less than a minute.</p>
          <div className="mt-5">
            <PhoneAuth
              embedded
              onSuccess={() => {
                markSignedIn();
                load();
              }}
            />
          </div>
        </section>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl bg-white p-8 shadow-sm">
        <p className="font-semibold text-[#0b1a45]">{error}</p>
        <button type="button" onClick={load} className="mt-3 inline-flex rounded-full bg-[#ffc928] px-4 py-2 text-sm font-bold">
          Try again
        </button>
      </div>
    );
  }
  if (!account) return <div className="h-80 animate-pulse rounded-3xl bg-white" />;

  return (
    <div className="overflow-hidden rounded-3xl border border-[#eee] bg-white shadow-[0_10px_30px_rgba(20,20,20,0.04)]">
      <div className="flex gap-2 overflow-x-auto border-b border-[#eceef4] p-3 lg:hidden">
        {tabs.map((item) => (
          <button key={item.id} type="button" onClick={() => select(item.id)} className={`shrink-0 rounded-full px-3 py-2 text-sm font-semibold ${tab === item.id ? "bg-[#fff4cc]" : "bg-[#f7f7f7]"}`}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="lg:grid lg:grid-cols-[240px_1fr]">
        <aside className="hidden border-r border-[#eceef4] p-4 lg:block">
          <p className="px-3 text-sm font-bold">{formatPhone(account.user.phone) || account.user.name}</p>
          <p className="px-3 text-xs text-[#888]">{account.user.email}</p>
          <nav className="mt-4 space-y-1">
            {tabs.map((item) => {
              const active = tab === item.id;
              return (
                <button key={item.id} type="button" onClick={() => select(item.id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${active ? "bg-[#fff6cc] font-bold" : "hover:bg-[#f5f6fa]"}`}>
                  <item.icon size={16} /> {item.label}
                </button>
              );
            })}
            <button type="button" onClick={() => setConfirmLogout(true)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[#b42318] hover:bg-[#fff5f5]">
              <LogOut size={16} /> Logout
            </button>
          </nav>
        </aside>
        <motion.section key={tab} initial={reduce ? undefined : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="min-w-0 p-4 sm:p-6">
          {tab === "orders" ? <Orders orders={orders} /> : null}
          {tab === "addresses" ? <Addresses account={account} onChange={load} /> : null}
          {tab === "prescriptions" ? <Unavailable title="My Prescriptions" body="Prescription storage is not connected yet. KRACS will list uploads here once private document storage is available. Nothing has been saved." /> : null}
          {tab === "gifts" ? <Unavailable title="E-Gift Cards" body="Gift cards are not available yet. A balance will appear here only after KRACS issues a card to this account." /> : null}
          {tab === "privacy" ? <Privacy account={account} onChange={load} /> : null}
        </motion.section>
      </div>
      {confirmLogout ? (
        <div className="kracs-overlay fixed inset-0 z-50 grid place-items-center bg-black/30 px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl" role="dialog" aria-modal="true">
            <h2 className="text-lg font-bold">Log out of KRACS?</h2>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmLogout(false)} className="rounded-full px-4 py-2 text-sm font-semibold">Cancel</button>
              <button type="button" disabled={pending} onClick={logout} className="rounded-full bg-[#0b1a45] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{pending ? "Signing out…" : "Log out"}</button>
            </div>
          </div>
        </div>
      ) : null}
      <button type="button" onClick={() => setConfirmLogout(true)} className="m-4 flex min-h-11 items-center gap-2 text-sm font-semibold text-[#b42318] lg:hidden">
        <LogOut size={16} /> Logout
      </button>
    </div>
  );
}

function Orders({ orders }: { orders: OrderRow[] }) {
  if (orders.length === 0) {
    return (
      <div className="grid min-h-[320px] place-items-center text-center">
        <div>
          <Package className="mx-auto text-[#f0b429]" size={56} />
          <h1 className="mt-4 text-2xl font-black">My Orders</h1>
          <p className="mt-2 text-sm text-[#666]">Oops, you haven&apos;t placed an order yet.</p>
          <Link href="/" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-[#ffc928] px-5 text-sm font-bold">Shop Now</Link>
        </div>
      </div>
    );
  }
  return (
    <div>
      <h1 className="text-2xl font-black">My Orders</h1>
      <div className="mt-4 space-y-3">
        {orders.map((order) => {
          const item = order.sellerOrders.flatMap((part) => part.items)[0];
          const image = item?.variant?.product?.images?.[0]?.url;
          const quantity = order.sellerOrders.reduce((sum, part) => sum + part.items.reduce((inner, row) => inner + row.quantity, 0), 0);
          const payment = order.payments[0]?.status;
          return (
            <article key={order.id} className="flex flex-col gap-3 rounded-2xl border border-[#eceef4] p-3 sm:flex-row sm:items-center">
              <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#f5f6fa]">
                {image ? <img src={image} alt="" className="h-full w-full object-contain" /> : <Package size={20} className="text-[#ccc]" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-[#888]">Order #{order.number} · {new Date(order.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>
                <p className="truncate text-sm font-bold">{item?.title || "KRACS order"}</p>
                <p className="text-xs text-[#666]">Qty: {quantity} · {inr(order.grandTotalPaise)}</p>
                <p className="mt-1 text-xs">
                  <span className="font-semibold text-[#1f9d55]">{titleCase(order.status)}</span>
                  {payment ? <span className="text-[#888]"> · Payment {titleCase(payment)}</span> : null}
                </p>
              </div>
              <Link href={`/account/orders/${order.id}`} className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#eee] px-4 text-sm font-bold">View Details</Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function Addresses({ account, onChange }: { account: Account; onChange: () => void }) {
  const [form, setForm] = useState<typeof emptyAddress | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const rows = account.customer?.addresses ?? [];

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form) return;
    if (form.line1.trim().length < 3 || form.city.trim().length < 2 || form.state.trim().length < 2 || !/^\d{6}$/.test(form.pincode) || !/^\d{10}$/.test(form.phone)) {
      setMessage("Add a full address, a 6-digit pincode, and a 10-digit mobile number.");
      return;
    }
    setBusy(true);
    setMessage("");
    const body = { ...form, line2: form.line2 || undefined };
    try {
      if (editing) await api(`/account/addresses/${editing}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/account/addresses", { method: "POST", body: JSON.stringify(body) });
      setForm(null);
      setEditing(null);
      onChange();
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "The address could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this address?")) return;
    await api(`/account/addresses/${id}`, { method: "DELETE" });
    onChange();
  }

  async function makeDefault(id: string) {
    await api(`/account/addresses/${id}`, { method: "PATCH", body: JSON.stringify({ isDefault: true }) });
    onChange();
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-black">Saved Addresses</h1>
        <button type="button" onClick={() => { setEditing(null); setForm(emptyAddress); }} className="rounded-full bg-[#ffc928] px-4 py-2 text-sm font-bold">Add New Address</button>
      </div>
      {rows.length === 0 && !form ? <p className="mt-6 text-sm text-[#666]">No addresses saved yet.</p> : null}
      <div className="mt-4 space-y-3">
        {rows.map((address) => (
          <article key={address.id} className="rounded-2xl border border-[#eceef4] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold">{account.user.name} <span className="ml-2 rounded-full bg-[#fff6cc] px-2 py-0.5 text-xs">{address.label}</span> {address.isDefault ? <span className="text-xs text-[#1f9d55]">Default</span> : null}</p>
                <p className="mt-1 text-sm text-[#555]">{formatPhone(address.phone)}</p>
                <p className="mt-1 text-sm text-[#555]">{address.line1}{address.line2 ? `, ${address.line2}` : ""}, {address.city}, {address.state} – {address.pincode}</p>
              </div>
              <div className="flex shrink-0 gap-2 text-xs font-bold">
                <button type="button" onClick={() => { setEditing(address.id); setForm({ label: address.label, line1: address.line1, line2: address.line2 || "", city: address.city, state: address.state, pincode: address.pincode, phone: address.phone, isDefault: address.isDefault }); }}>Edit</button>
                {!address.isDefault ? <button type="button" onClick={() => makeDefault(address.id)}>Set default</button> : null}
                <button type="button" className="text-[#b42318]" onClick={() => remove(address.id)}>Delete</button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {form ? (
        <form onSubmit={save} className="mt-4 grid gap-3 rounded-2xl bg-[#f5f6fa] p-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Type
            <select value={form.label} onChange={(event) => setForm({ ...form, label: event.target.value })} className="mt-1 h-11 w-full rounded-xl border border-[#eee] bg-white px-3">
              <option>Home</option>
              <option>Work</option>
              <option>Other</option>
            </select>
          </label>
          <label className="text-sm font-semibold">Mobile *
            <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value.replace(/\D/g, "").slice(0, 10) })} inputMode="numeric" className="mt-1 h-11 w-full rounded-xl border border-[#eee] px-3" />
          </label>
          <label className="text-sm font-semibold sm:col-span-2">Address *
            <input value={form.line1} onChange={(event) => setForm({ ...form, line1: event.target.value })} className="mt-1 h-11 w-full rounded-xl border border-[#eee] px-3" />
          </label>
          <label className="text-sm font-semibold sm:col-span-2">Landmark
            <input value={form.line2} onChange={(event) => setForm({ ...form, line2: event.target.value })} className="mt-1 h-11 w-full rounded-xl border border-[#eee] px-3" />
          </label>
          <label className="text-sm font-semibold">City *
            <input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} className="mt-1 h-11 w-full rounded-xl border border-[#eee] px-3" />
          </label>
          <label className="text-sm font-semibold">State *
            <input value={form.state} onChange={(event) => setForm({ ...form, state: event.target.value })} className="mt-1 h-11 w-full rounded-xl border border-[#eee] px-3" />
          </label>
          <label className="text-sm font-semibold">Pincode *
            <input value={form.pincode} onChange={(event) => setForm({ ...form, pincode: event.target.value.replace(/\D/g, "").slice(0, 6) })} inputMode="numeric" className="mt-1 h-11 w-full rounded-xl border border-[#eee] px-3" />
          </label>
          <label className="flex items-center gap-2 self-end text-sm font-semibold">
            <input type="checkbox" checked={form.isDefault} onChange={(event) => setForm({ ...form, isDefault: event.target.checked })} /> Default address
          </label>
          {message ? <p className="text-sm text-[#b42318] sm:col-span-2" role="alert">{message}</p> : null}
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} className="rounded-full bg-[#ffc928] px-4 py-2 text-sm font-bold disabled:opacity-60">{busy ? "Saving…" : "Save address"}</button>
            <button type="button" onClick={() => { setForm(null); setEditing(null); }} className="rounded-full px-4 py-2 text-sm font-semibold">Cancel</button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

function Privacy({ account, onChange }: { account: Account; onChange: () => void }) {
  const [language, setLanguage] = useState(account.customer?.language || "en");
  const [note, setNote] = useState("");

  async function saveLanguage(next: string) {
    setLanguage(next);
    try {
      await api("/account", { method: "PATCH", body: JSON.stringify({ language: next }) });
      setNote("Language saved.");
      onChange();
    } catch (caught) {
      setNote(caught instanceof Error ? caught.message : "The preference could not be saved.");
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-black">Account Privacy</h1>
      <dl className="mt-4 space-y-3 text-sm">
        <div><dt className="text-[#888]">Name</dt><dd className="font-semibold">{account.user.name}</dd></div>
        <div><dt className="text-[#888]">Mobile</dt><dd className="font-semibold">{formatPhone(account.user.phone) || "Not added"}</dd></div>
        <div><dt className="text-[#888]">Email</dt><dd className="font-semibold">{account.user.email || "Not added"}</dd></div>
      </dl>
      <label className="mt-5 block text-sm font-semibold">Language
        <select value={language} onChange={(event) => saveLanguage(event.target.value)} className="mt-1 h-11 w-full max-w-xs rounded-xl border border-[#eee] px-3">
          <option value="en">English</option>
          <option value="hi">Hindi</option>
        </select>
      </label>
      {note ? <p className="mt-2 text-sm" role="status">{note}</p> : null}
      <div className="mt-6 space-y-2 rounded-2xl bg-[#f5f6fa] p-4 text-sm text-[#555]">
        <p className="flex items-center gap-2 font-semibold text-[#222]"><Lock size={15} /> Security</p>
        <p>Password changes are not available from this page yet. KRACS never shows your password.</p>
        <p>Account deletion is not available yet. Contact support if you need the account closed.</p>
        <Link href="/account/support" className="font-bold text-[#8a5a00] underline">Contact support</Link>
      </div>
    </div>
  );
}

function Unavailable({ title, body }: { title: string; body: string }) {
  return (
    <div className="grid min-h-[280px] place-items-center text-center">
      <div className="max-w-md">
        <h1 className="text-2xl font-black">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-[#666]">{body}</p>
      </div>
    </div>
  );
}
