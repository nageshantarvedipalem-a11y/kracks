"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Bell, ChevronDown, HelpCircle, LayoutDashboard, LogOut, Menu, Search, ShoppingBag, X } from "lucide-react";
import { api } from "@/lib/api";
import { markSignedOut } from "@/lib/shopping";

type LinkItem = { label: string; href: string };
type Group = { label: string; href?: string; children?: LinkItem[] };

const groups: Group[] = [
  { label: "Dashboard", href: "/admin" },
  { label: "Orders", children: [
    { label: "All orders", href: "/admin/orders" },
    { label: "Processing", href: "/admin/orders?bucket=processing" },
    { label: "Shipped", href: "/admin/orders?bucket=shipped" },
    { label: "Delivered", href: "/admin/orders?bucket=delivered" },
    { label: "Cancelled", href: "/admin/orders?bucket=cancelled" },
    { label: "Returns and refunds", href: "/admin/orders?bucket=returned" },
  ]},
  { label: "Products", children: [
    { label: "All products", href: "/admin/products" },
    { label: "Pending approval", href: "/admin/products?status=PENDING_REVIEW" },
    { label: "Product reviews", href: "/admin/reviews" },
  ]},
  { label: "Categories", children: [
    { label: "Main categories", href: "/admin/categories" },
    { label: "Subcategories", href: "/admin/categories?view=sub" },
  ]},
  { label: "Sellers", children: [
    { label: "All sellers", href: "/admin/sellers" },
    { label: "Applications", href: "/admin/sellers?status=PENDING" },
    { label: "Seller payouts", href: "/admin/payments" },
  ]},
  { label: "Customers", children: [
    { label: "All customers", href: "/admin/customers" },
    { label: "Support tickets", href: "/admin/support" },
  ]},
  { label: "Inventory", children: [
    { label: "Stock", href: "/admin/inventory" },
    { label: "Low stock", href: "/admin/inventory?view=low" },
    { label: "Out of stock", href: "/admin/inventory?view=out" },
  ]},
  { label: "Deals and offers", href: "/admin/coupons" },
  { label: "Banners", href: "/admin/banners" },
  { label: "Rewards", href: "/admin/rewards" },
  { label: "Refer and earn", href: "/admin/referrals" },
  { label: "Buy later", href: "/admin/buy-later" },
  { label: "Payments and payouts", href: "/admin/payments" },
  { label: "Reports", href: "/admin/reports" },
  { label: "Announcements", href: "/admin/announcements" },
  { label: "Content", href: "/admin/content" },
  { label: "Settings", href: "/admin/settings" },
];

function active(href: string, pathname: string, search: string) {
  const [path, query] = href.split("?");
  if (path === "/admin") return pathname === "/admin";
  if (pathname !== path) return false;
  if (!query) return !search;
  return search === `?${query}`;
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const searchText = search ? `?${search}` : "";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<"none" | "alerts" | "help" | "profile">("none");
  const [query, setQuery] = useState("");
  const [me, setMe] = useState<{ name: string; roles: string[] } | null>(null);
  const [attention, setAttention] = useState(0);
  const [alerts, setAlerts] = useState<{ href: string; text: string }[]>([]);
  const openGroups = useMemo(() => groups.map((group) => group.children?.some((item) => active(item.href, pathname, searchText)) ?? false), [pathname, searchText]);
  const [expanded, setExpanded] = useState<boolean[]>(openGroups);

  useEffect(() => {
    api<{ user: { name: string; roles: string[] } }>("/auth/me").then((data) => setMe(data.user)).catch(() => setMe(null));
    api<{ attention: { pendingSellers: number; lowStock: number; openTickets: number }; pendingSellers: number }>("/admin/overview").then((data) => {
      const items = [
        data.attention.pendingSellers ? { href: "/admin/sellers?status=PENDING", text: `${data.attention.pendingSellers} seller application${data.attention.pendingSellers === 1 ? "" : "s"} waiting` } : null,
        data.attention.lowStock ? { href: "/admin/inventory?view=low", text: `${data.attention.lowStock} variant${data.attention.lowStock === 1 ? "" : "s"} at or below the low-stock line` } : null,
        data.attention.openTickets ? { href: "/admin/support", text: `${data.attention.openTickets} open support ticket${data.attention.openTickets === 1 ? "" : "s"}` } : null,
      ].filter((item): item is { href: string; text: string } => Boolean(item));
      setAlerts(items);
      setAttention(items.length);
    }).catch(() => setAttention(0));
  }, []);

  useEffect(() => { setOpen(false); setPanel("none"); }, [pathname, searchText]);

  function searchFor(event: FormEvent) {
    event.preventDefault();
    if (query.trim().length < 2) return;
    router.push(`/admin/search?q=${encodeURIComponent(query.trim())}`);
  }

  async function signOut() {
    await api("/auth/logout", { method: "POST", body: "{}" }).catch(() => undefined);
    markSignedOut();
    router.push("/");
    router.refresh();
  }

  const role = me?.roles.includes("SUPER_ADMIN") ? "Super admin" : me?.roles.includes("ADMIN_STAFF") ? "Admin staff" : "Admin";

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-[#1a1a1a]">
      <aside className={`fixed inset-y-0 left-0 z-40 w-[260px] border-r border-[#ece7dc] bg-white transition-transform duration-200 ${open ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}>
        <div className="flex h-16 items-center gap-3 px-5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFC107]"><ShoppingBag size={18} /></span>
          <span><span className="block text-sm font-black leading-none">KRACS</span><span className="text-xs text-[#8a8172]">Admin panel</span></span>
        </div>
        <nav className="h-[calc(100vh-4rem)] overflow-y-auto px-3 pb-6" aria-label="Admin">
          {groups.map((group, index) => {
            const Icon = index === 0 ? LayoutDashboard : null;
            if (group.href) {
              const on = active(group.href, pathname, searchText);
              return (
                <Link prefetch={false} key={group.label} href={group.href} className={`mb-1 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${on ? "bg-[#FFC107]" : "hover:bg-[#f7f4ea]"}`}>
                  {Icon ? <Icon size={16} /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                  {group.label}
                </Link>
              );
            }
            const childOn = group.children?.some((item) => active(item.href, pathname, searchText));
            return (
              <div key={group.label} className="mb-1">
                <button type="button" className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold ${childOn ? "text-[#1a1a1a]" : "text-[#3d3a33]"} hover:bg-[#f7f4ea]`} aria-expanded={expanded[index]} onClick={() => setExpanded((current) => current.map((value, position) => position === index ? !value : value))}>
                  {group.label}
                  <ChevronDown size={14} className={`transition ${expanded[index] ? "rotate-180" : ""}`} />
                </button>
                {expanded[index] ? (
                  <div className="ml-3 border-l border-[#f0eadc] pl-2">
                    {group.children?.map((item) => (
                      <Link prefetch={false} key={item.href} href={item.href} className={`block rounded-lg px-3 py-2 text-sm ${active(item.href, pathname, searchText) ? "bg-[#FFF4C2] font-bold" : "text-[#5c5344] hover:bg-[#f7f4ea]"}`}>{item.label}</Link>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>
      </aside>
      {open ? <button type="button" aria-label="Close menu" className="fixed inset-0 z-[35] bg-black/30 lg:hidden" onClick={() => setOpen(false)} /> : null}
      <div className="min-w-0 lg:pl-[260px]">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-[#ece7dc] bg-white/95 px-4 backdrop-blur sm:px-6">
          <button type="button" className="grid h-10 w-10 place-items-center rounded-xl border border-[#ece7dc] lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={18} /></button>
          <form onSubmit={searchFor} className="relative mx-auto min-w-0 w-full max-w-xl flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8172]" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search orders, products, sellers, customers" className="h-10 w-full rounded-full border border-[#ece7dc] bg-[#fafafa] pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-[#FFC107]" />
          </form>
          <button type="button" aria-label="Notifications" className="relative grid h-10 w-10 place-items-center rounded-full hover:bg-[#f7f4ea]" onClick={() => setPanel(panel === "alerts" ? "none" : "alerts")}>
            <Bell size={18} />
            {attention ? <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#e11d48] px-1 text-[10px] font-bold text-white">{attention}</span> : null}
          </button>
          <button type="button" aria-label="Help" className="grid h-10 w-10 place-items-center rounded-full hover:bg-[#f7f4ea]" onClick={() => setPanel(panel === "help" ? "none" : "help")}><HelpCircle size={18} /></button>
          <button type="button" className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-[#f7f4ea]" onClick={() => setPanel(panel === "profile" ? "none" : "profile")}>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#FFC107] text-xs font-black">{(me?.name || "A").slice(0, 2).toUpperCase()}</span>
            <span className="hidden text-left sm:block"><span className="block text-sm font-bold leading-none">{me?.name || "Admin"}</span><span className="text-xs text-[#8a8172]">{role}</span></span>
          </button>
          {panel !== "none" ? (
            <div className="kracs-pop absolute right-4 top-14 z-40 w-[min(100%-2rem,20rem)] rounded-2xl border border-[#ece7dc] bg-white p-4 shadow-xl">
              {panel === "alerts" ? (
                alerts.length ? alerts.map((item) => <Link prefetch={false} key={item.href} href={item.href} className="block border-b border-[#f3efe4] py-2 text-sm last:border-0 hover:text-[#8a5a00]">{item.text}</Link>) : <p className="text-sm text-[#5c5344]">Nothing needs attention right now.</p>
              ) : null}
              {panel === "help" ? <p className="text-sm leading-6 text-[#5c5344]">Platform admins sign in with email. Sellers and customers cannot open this desk. Payout actions stay limited to accounts that have the payouts permission.</p> : null}
              {panel === "profile" ? (
                <button type="button" onClick={() => void signOut()} className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold hover:bg-[#f7f4ea]"><LogOut size={16} /> Sign out</button>
              ) : null}
              <button type="button" className="absolute right-3 top-3 text-[#8a8172]" aria-label="Close panel" onClick={() => setPanel("none")}><X size={14} /></button>
            </div>
          ) : null}
        </header>
        <main className="desk-motion min-w-0 px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
