"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Bell, Box, ChevronDown, Headset, HelpCircle, IndianRupee, LayoutDashboard, LogOut, Menu, MessageSquare, Package, Search, Settings, ShoppingBag, Star, Store, Tag, X } from "lucide-react";
import { api } from "@/lib/api";
import { markSignedOut } from "@/lib/shopping";

type Item = { label: string; href: string };
type Group = { label: string; href?: string; icon: typeof LayoutDashboard; children?: Item[] };

const groups: Group[] = [
  { label: "Dashboard", href: "/seller", icon: LayoutDashboard },
  { label: "Orders", icon: ShoppingBag, children: [
    { label: "All orders", href: "/seller/orders" },
    { label: "New orders", href: "/seller/orders?bucket=new" },
    { label: "Processing", href: "/seller/orders?bucket=processing" },
    { label: "Ready to ship", href: "/seller/orders?bucket=packed" },
    { label: "Shipped", href: "/seller/orders?bucket=shipped" },
    { label: "Delivered", href: "/seller/orders?bucket=delivered" },
    { label: "Cancelled", href: "/seller/orders?bucket=cancelled" },
    { label: "Return requests", href: "/seller/orders?bucket=returned" },
  ]},
  { label: "Products", icon: Package, children: [
    { label: "All products", href: "/seller/products" },
    { label: "Add new product", href: "/seller/products/new" },
    { label: "Pending approval", href: "/seller/products?status=PENDING_REVIEW" },
    { label: "Rejected products", href: "/seller/products?status=ARCHIVED" },
  ]},
  { label: "Inventory", icon: Box, children: [
    { label: "Stock overview", href: "/seller/inventory" },
    { label: "Low stock", href: "/seller/inventory?view=low" },
    { label: "Out of stock", href: "/seller/inventory?view=out" },
    { label: "Inventory history", href: "/seller/inventory?view=history" },
  ]},
  { label: "Pricing and offers", href: "/seller/offers", icon: Tag },
  { label: "Earnings and payouts", href: "/seller/finance", icon: IndianRupee },
  { label: "Reports and analytics", href: "/seller/reports", icon: Store },
  { label: "Reviews", href: "/seller/reviews", icon: Star },
  { label: "Messages", href: "/seller/messages", icon: MessageSquare },
  { label: "Profile and settings", href: "/seller/profile", icon: Settings },
  { label: "Support", href: "/seller/support", icon: HelpCircle },
];

function active(href: string, pathname: string, search: string) {
  const [path, query] = href.split("?");
  if (path === "/seller") return pathname === "/seller";
  if (pathname !== path) return false;
  if (!query) return !search;
  return search === `?${query}`;
}

export function VendorShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const searchText = search ? `?${search}` : "";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<"none" | "alerts" | "help" | "profile">("none");
  const [query, setQuery] = useState("");
  const [me, setMe] = useState<{ name: string } | null>(null);
  const [store, setStore] = useState("");
  const [notes, setNotes] = useState<{ id: string; title: string; body: string }[]>([]);
  const openGroups = groups.map((group) => group.children?.some((item) => active(item.href, pathname, searchText)) ?? false);
  const [expanded, setExpanded] = useState<boolean[]>(openGroups);

  useEffect(() => {
    api<{ user: { name: string } }>("/auth/me").then((data) => setMe(data.user)).catch(() => setMe(null));
    api<{ businessName: string }>("/seller/profile").then((data) => setStore(data.businessName)).catch(() => setStore(""));
    api<{ id: string; title: string; body: string; readAt: string | null }[]>("/notifications").then((rows) => setNotes(rows.filter((row) => !row.readAt).slice(0, 5))).catch(() => setNotes([]));
  }, []);

  useEffect(() => { setOpen(false); setPanel("none"); }, [pathname, searchText]);

  function searchFor(event: FormEvent) {
    event.preventDefault();
    if (query.trim().length < 2) return;
    router.push(`/seller/orders?q=${encodeURIComponent(query.trim())}`);
  }

  async function signOut() {
    await api("/auth/logout", { method: "POST", body: "{}" }).catch(() => undefined);
    markSignedOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-[#1a1a1a]">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[250px] flex-col border-r border-[#ece7dc] bg-white transition-transform duration-200 ${open ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}>
        <div className="flex h-16 items-center gap-3 px-5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FFC107]"><ShoppingBag size={18} /></span>
          <span><span className="block text-sm font-black leading-none">KRACS</span><span className="text-xs text-[#8a8172]">Vendor panel</span></span>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-4" aria-label="Vendor">
          {groups.map((group, index) => {
            const Icon = group.icon;
            if (group.href) {
              const on = active(group.href, pathname, searchText);
              return (
                <Link prefetch={false} key={group.label} href={group.href} className={`mb-1 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${on ? "bg-[#FFC107]" : "hover:bg-[#f7f4ea]"}`}>
                  <Icon size={16} />
                  {group.label}
                </Link>
              );
            }
            const childOn = group.children?.some((item) => active(item.href, pathname, searchText));
            return (
              <div key={group.label} className="mb-1">
                <button type="button" className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold hover:bg-[#f7f4ea] ${childOn ? "text-[#1a1a1a]" : ""}`} aria-expanded={expanded[index]} onClick={() => setExpanded((current) => current.map((value, position) => position === index ? !value : value))}>
                  <span className="flex items-center gap-2"><Icon size={16} />{group.label}</span>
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
        <Link prefetch={false} href="/seller/support" className="m-3 rounded-2xl bg-[#fff7d6] p-4 text-sm">
          <span className="mb-2 grid h-8 w-8 place-items-center rounded-full bg-white"><Headset size={16} /></span>
          <p className="font-black">Need help?</p>
          <p className="mt-1 text-xs leading-5 text-[#6b6458]">Contact KRACS support from this store.</p>
          <span className="mt-3 inline-flex rounded-full border border-[#e7c56a] bg-white px-3 py-1.5 text-xs font-bold">Raise a ticket</span>
        </Link>
      </aside>
      {open ? <button type="button" aria-label="Close menu" className="fixed inset-0 z-[35] bg-black/30 lg:hidden" onClick={() => setOpen(false)} /> : null}
      <div className="min-w-0 lg:pl-[250px]">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-[#ece7dc] bg-white/95 px-4 backdrop-blur sm:px-6">
          <button type="button" className="grid h-10 w-10 place-items-center rounded-xl border border-[#ece7dc] lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={18} /></button>
          <form onSubmit={searchFor} className="relative mx-auto min-w-0 w-full max-w-xl flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8a8172]" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search orders, products, or reports..." className="h-10 w-full rounded-full border border-[#ece7dc] bg-[#fafafa] pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-[#FFC107]" />
          </form>
          <button type="button" aria-label="Notifications" className="relative grid h-10 w-10 place-items-center rounded-full hover:bg-[#f7f4ea]" onClick={() => setPanel(panel === "alerts" ? "none" : "alerts")}>
            <Bell size={18} />
            {notes.length ? <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#e11d48] px-1 text-[10px] font-bold text-white">{notes.length}</span> : null}
          </button>
          <button type="button" aria-label="Help" className="grid h-10 w-10 place-items-center rounded-full hover:bg-[#f7f4ea]" onClick={() => setPanel(panel === "help" ? "none" : "help")}><HelpCircle size={18} /></button>
          <button type="button" className="flex min-w-0 items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-[#f7f4ea]" onClick={() => setPanel(panel === "profile" ? "none" : "profile")}>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FFC107] text-xs font-black">{(store || me?.name || "V").slice(0, 1).toUpperCase()}</span>
            <span className="hidden min-w-0 text-left sm:block"><span className="block max-w-[9rem] truncate text-sm font-bold leading-none">{store || "Your store"}</span><span className="text-xs text-[#8a8172]">Vendor</span></span>
            <ChevronDown size={14} className="hidden text-[#8a8172] sm:block" />
          </button>
          {panel !== "none" ? (
            <div className="kracs-pop absolute right-4 top-14 z-40 w-[min(100%-2rem,20rem)] rounded-2xl border border-[#ece7dc] bg-white p-4 shadow-xl">
              {panel === "alerts" ? notes.length ? notes.map((item) => <p key={item.id} className="border-b border-[#f3efe4] py-2 text-sm last:border-0"><span className="font-bold">{item.title}</span><br />{item.body}</p>) : <p className="text-sm text-[#5c5344]">No unread notifications.</p> : null}
              {panel === "help" ? <p className="text-sm leading-6 text-[#5c5344]">This desk shows only your store. Other vendors’ products, orders and earnings stay private. Payouts are completed by KRACS, not from this account.</p> : null}
              {panel === "profile" ? (
                <div className="space-y-1">
                  <Link prefetch={false} href="/seller/profile" className="block rounded-xl px-2 py-2 text-sm font-semibold hover:bg-[#f7f4ea]">Store profile</Link>
                  <button type="button" onClick={() => void signOut()} className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold hover:bg-[#f7f4ea]"><LogOut size={16} /> Sign out</button>
                </div>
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
