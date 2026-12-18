"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  BadgePercent,
  Gift,
  Heart,
  HeadphonesIcon,
  Menu,
  Search,
  Share2,
  ShoppingCart,
  Store,
  UserRound,
  X,
} from "lucide-react";
import { AccountMenu } from "@/components/account/account-menu";
import { BrandLogo } from "@/components/shop/brand-logo";
import { api } from "@/lib/api";
import { openPrivate, shoppingCopy, signedIn } from "@/lib/shopping";
import type { CartView } from "@kracs/types";

import { shopMenu } from "@/lib/shop-menu";

const moreLinks = [
  { name: "Multi-Vendor", href: "/multi-vendor", icon: Store },
  { name: "Rewards", href: "/rewards", icon: Gift },
  { name: "Refer & Earn", href: "/refer", icon: Share2 },
  { name: "Support", href: "/account/support", icon: HeadphonesIcon },
  { name: "Become a Seller", href: "/register?account=seller", icon: BadgePercent },
];

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const onDeals = pathname === "/deals";
  const [query, setQuery] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [count, setCount] = useState(0);
  const [auth, setAuth] = useState<"unknown" | "in" | "out">("unknown");
  const [suggestions, setSuggestions] = useState<Array<{ slug: string; title: string }>>([]);
  const [current, setCurrent] = useState("/");

  useEffect(() => {
    setCurrent(`${window.location.pathname.replace(/\/$/, "") || "/"}${window.location.search}`);
    setDrawer(false);
  }, [pathname]);

  useEffect(() => {
    let live = true;
    const sync = () => {
      void signedIn().then((value) => {
        if (live) setAuth(value ? "in" : "out");
      });
    };
    sync();
    window.addEventListener("kracs-auth", sync);
    return () => {
      live = false;
      window.removeEventListener("kracs-auth", sync);
    };
  }, []);

  useEffect(() => {
    if (auth !== "in") {
      setCount(0);
      return;
    }
    function load() {
      api<CartView>("/cart")
        .then((cart) => {
          const items = cart.groups.reduce((sum, group) => sum + group.items.reduce((inner, item) => inner + item.quantity, 0), 0);
          setCount(items);
        })
        .catch(() => setCount(0));
    }
    load();
    window.addEventListener("kracs-cart", load);
    return () => window.removeEventListener("kracs-cart", load);
  }, [auth]);

  useEffect(() => {
    if (!onDeals) return;
    setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
  }, [onDeals]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(() => {
      api<Array<{ slug: string; title: string }>>(`/search/suggest?q=${encodeURIComponent(query.trim())}`)
        .then((items) => setSuggestions(items))
        .catch(() => setSuggestions([]));
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query]);

  function guardPrivate(event: { preventDefault: () => void }, href: string, copy: { readonly title: string; readonly body: string }) {
    if (auth === "in") return;
    event.preventDefault();
    void openPrivate(href, copy);
  }

  function onSearch(event: FormEvent) {
    event.preventDefault();
    const trimmed = query.trim();
    setSuggestions([]);
    if (onDeals) {
      const next = new URLSearchParams(window.location.search);
      if (trimmed) next.set("q", trimmed);
      else next.delete("q");
      const search = next.toString();
      router.push(search ? `/deals?${search}` : "/deals");
      return;
    }
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
  }

  const isActive = (href: string) => current === href;

  return (
    <header className="sticky top-0 z-30 bg-[#0b1a45] text-white shadow-[0_6px_24px_-12px_rgba(3,10,35,0.8)]">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:gap-x-5 md:flex-nowrap">
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setDrawer(true)}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white/90 hover:bg-white/10"
        >
          <Menu size={26} />
        </button>

        <BrandLogo className="shrink-0" />

        <form onSubmit={onSearch} className="relative order-last w-full min-w-0 basis-full md:order-none md:basis-auto md:flex-1">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#5b6478]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search for kitchen hacks, organizers, daily essentials..."
            className="h-12 w-full rounded-full border-2 border-transparent bg-white pl-11 pr-16 text-sm text-[#1b2238] outline-none placeholder:text-[#7a8194] focus:border-[#f5b400]"
          />
          <button
            type="submit"
            aria-label="Search"
            className="absolute right-1.5 top-1/2 grid h-9 w-12 -translate-y-1/2 place-items-center rounded-full bg-gradient-to-b from-[#ffd23f] to-[#f5a800] text-[#0b1a45] shadow-inner"
          >
            <Search size={18} strokeWidth={2.6} />
          </button>
          {suggestions.length > 0 ? (
            <div className="absolute left-0 right-0 top-14 z-40 overflow-hidden rounded-2xl border border-[#e8e8ef] bg-white text-[#1b2238] shadow-2xl">
              {suggestions.map((item) => (
                <Link
                  key={item.slug}
                  href={`/p/${item.slug}`}
                  onClick={() => {
                    setQuery("");
                    setSuggestions([]);
                  }}
                  className="block px-4 py-2.5 text-sm hover:bg-[#fff6d6]"
                >
                  {item.title}
                </Link>
              ))}
            </div>
          ) : null}
        </form>

        <nav className="ml-auto flex items-center gap-1 sm:gap-3 md:ml-0">
          {auth === "in" ? (
            <AccountMenu compact />
          ) : (
            // A real link to /account, which shows the sign-in form in full. It used to only open a
            // dialog, so there was no visible login if that did not appear.
            <HeaderIcon label="Login / Signup" href="/account">
              <UserRound size={24} />
            </HeaderIcon>
          )}
          <HeaderIcon label="Wishlist" href="/wishlist" data-wishlist-target onClick={(event) => guardPrivate(event, "/wishlist", shoppingCopy.wishlist)}>
            <Heart size={24} />
          </HeaderIcon>
          <HeaderIcon label="Cart" href="/cart" onClick={(event) => guardPrivate(event, "/cart", shoppingCopy.cartPage)}>
            <span className="relative">
              <ShoppingCart size={24} />
              <span key={count} className="kx-badge-pop absolute -right-2.5 -top-2.5 grid h-5 min-w-5 place-items-center rounded-full bg-[#f5b400] px-1 text-[11px] font-extrabold text-[#0b1a45]">
                {count}
              </span>
            </span>
          </HeaderIcon>
        </nav>
      </div>

      <div className="border-t border-white/10 bg-[#0d1f52]">
        <nav className="mx-auto flex max-w-[1280px] items-center gap-1 overflow-x-auto px-4 [scrollbar-width:none] lg:justify-between lg:px-8">
          {shopMenu.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.name}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`kx-navlink relative whitespace-nowrap px-3 py-3 text-[15px] font-medium transition-colors hover:text-[#ffc928] ${active ? "text-[#ffc928]" : "text-white/90"}`}
              >
                {item.name}
                {active ? <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-[#ffc928]" /> : null}
              </Link>
            );
          })}
        </nav>
      </div>

      {drawer ? (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-[#030a23]/60" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[300px] max-w-[85vw] flex-col overflow-y-auto bg-[#0b1a45] p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <BrandLogo />
              <button type="button" aria-label="Close menu" onClick={() => setDrawer(false)} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-white/10">
                <X size={22} />
              </button>
            </div>
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-[#ffc928]">Shop</p>
            {shopMenu.map((item) => (
              <Link key={item.name} href={item.href} className="mt-1 rounded-lg px-2 py-2 text-[15px] hover:bg-white/10">
                {item.name}
              </Link>
            ))}
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-[#ffc928]">More</p>
            {moreLinks.map((item) => (
              <Link key={item.name} href={item.href} className="mt-1 flex items-center gap-2 rounded-lg px-2 py-2 text-[15px] hover:bg-white/10">
                <item.icon size={17} className="text-[#ffc928]" /> {item.name}
              </Link>
            ))}
          </aside>
        </div>
      ) : null}
    </header>
  );
}

function HeaderIcon({
  label,
  href,
  onClick,
  children,
  ...rest
}: {
  label: string;
  href?: string;
  onClick?: (event: React.MouseEvent) => void;
  children: React.ReactNode;
} & Record<string, unknown>) {
  const className = "kx-icon flex min-w-11 flex-col items-center gap-1 rounded-xl px-2 py-1 text-[13px] font-medium text-white/95 hover:text-[#ffc928]";
  const content = (
    <>
      {children}
      <span className="hidden whitespace-nowrap sm:block">{label}</span>
    </>
  );
  if (href) {
    return (
      <Link href={href} onClick={onClick} aria-label={label} className={className} {...rest}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} aria-label={label} className={className} {...rest}>
      {content}
    </button>
  );
}
