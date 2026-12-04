"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  BadgePercent,
  BookOpen,
  ChevronDown,
  CookingPot,
  Dumbbell,
  Flame,
  Gift,
  Heart,
  Headphones,
  HeadphonesIcon,
  LayoutGrid,
  MapPin,
  Puzzle,
  Search,
  Share2,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Store,
  UserRound,
} from "lucide-react";
import { AccountMenu } from "@/components/account/account-menu";
import { api } from "@/lib/api";
import { openPrivate, shoppingCopy, signedIn } from "@/lib/shopping";
import type { CartView } from "@kracs/types";

const categories = [
  { name: "Groceries", href: "/c/pantry", icon: ShoppingBasket },
  { name: "Mobiles", href: "/search?q=mobile", icon: Smartphone },
  { name: "Electronics", href: "/search?q=electronics", icon: Headphones },
  { name: "Fashion", href: "/c/textiles", icon: Shirt },
  { name: "Home & Kitchen", href: "/c/home", icon: CookingPot },
  { name: "Beauty & Personal Care", href: "/search?q=beauty", icon: Sparkles },
  { name: "Sports & Fitness", href: "/search?q=fitness", icon: Dumbbell },
  { name: "Books & Stationery", href: "/search?q=books", icon: BookOpen },
  { name: "Toys & Games", href: "/search?q=toys", icon: Puzzle },
];

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const onDeals = pathname === "/deals";
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [auth, setAuth] = useState<"unknown" | "in" | "out">("unknown");
  const [suggestions, setSuggestions] = useState<Array<{ slug: string; title: string }>>([]);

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
    if (!onDeals) {
      setSuggestions([]);
      return;
    }
    const q = new URLSearchParams(window.location.search).get("q") ?? "";
    setQuery(q);
  }, [onDeals]);

  useEffect(() => {
    if (!onDeals || query.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(() => {
      api<Array<{ slug: string; title: string }>>(`/search/suggest?q=${encodeURIComponent(query.trim())}`)
        .then((items) => setSuggestions(items))
        .catch(() => setSuggestions([]));
    }, 200);
    return () => window.clearTimeout(timer);
  }, [onDeals, query]);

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

  return (
    <header className="sticky top-0 z-30 border-b border-[#eee] bg-white">
      <div className="mx-auto flex max-w-[1180px] items-center gap-4 px-4 py-3">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#FFC107] text-[#1a1a1a]">
            <ShoppingBag size={20} strokeWidth={2.4} />
          </span>
          <span className="leading-tight">
            <span className="block text-[22px] font-extrabold tracking-tight text-[#1a1a1a]">KRACS</span>
            <span className="block text-[11px] font-medium text-[#8a8a8a]">Multi-Vendor Marketplace</span>
          </span>
        </Link>

        <button type="button" className="hidden items-center gap-2 rounded-full px-2 py-1 text-left lg:flex">
          <MapPin size={18} className="text-[#F5B400]" />
          <span className="leading-tight">
            <span className="block text-[11px] text-[#8d8d8d]">Deliver to</span>
            <span className="flex items-center gap-1 text-sm font-semibold text-[#222]">
              Hyderabad, 500081 <ChevronDown size={14} />
            </span>
          </span>
        </button>

        <form onSubmit={onSearch} className="relative min-w-0 flex-1">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#9a9a9a]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={onDeals ? "Search for deals, offers, brands..." : "Search for products, brands and more..."}
            className="h-11 w-full rounded-full border border-[#ececec] bg-[#fafafa] pl-10 pr-4 text-sm outline-none ring-[#FFC107] focus:ring-2"
          />
          {suggestions.length > 0 ? (
            <div className="absolute left-0 right-0 top-12 z-40 overflow-hidden rounded-2xl border border-[#eee] bg-white shadow-xl">
              {suggestions.map((item) => (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => {
                    setQuery(item.title);
                    setSuggestions([]);
                    const next = new URLSearchParams(window.location.search);
                    next.set("q", item.title);
                    router.push(`/deals?${next.toString()}`);
                  }}
                  className="block w-full px-4 py-2 text-left text-sm hover:bg-[#fff8e1]"
                >
                  {item.title}
                </button>
              ))}
            </div>
          ) : null}
        </form>

        <nav className="hidden items-center gap-4 text-[13px] font-medium text-[#3a3a3a] lg:flex">
          <Link href="/deals" className="flex flex-col items-center gap-1">
            <BadgePercent size={18} />
            Offers
          </Link>
          <Link href="/account/support" className="flex flex-col items-center gap-1">
            <HeadphonesIcon size={18} />
            Support
          </Link>
          {auth === "in" ? <AccountMenu /> : (
            <button type="button" onClick={() => void openPrivate("/account", shoppingCopy.login)} className="flex flex-col items-center gap-1">
              <UserRound size={18} />
              Login
            </button>
          )}
          <Link href="/wishlist" onClick={(event) => guardPrivate(event, "/wishlist", shoppingCopy.wishlist)} className="flex flex-col items-center gap-1">
            <Heart size={18} />
            Wishlist
          </Link>
          <Link href="/cart" onClick={(event) => guardPrivate(event, "/cart", shoppingCopy.cartPage)} className="relative flex flex-col items-center gap-1">
            <ShoppingCart size={18} />
            Cart
            {count > 0 ? (
              <span className="absolute -right-2 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-[#ff4d4f] px-1 text-[10px] font-bold text-white">
                {count}
              </span>
            ) : null}
          </Link>
        </nav>
        <span className="lg:hidden">{auth === "in" ? <AccountMenu compact /> : <button type="button" aria-label="Login" onClick={() => void openPrivate("/account", shoppingCopy.login)} className="grid h-10 w-10 place-items-center"><UserRound size={20} /></button>}</span>
        <Link href="/wishlist" onClick={(event) => guardPrivate(event, "/wishlist", shoppingCopy.wishlist)} className="lg:hidden" aria-label="Wishlist">
          <Heart size={20} />
        </Link>
        <Link href="/cart" onClick={(event) => guardPrivate(event, "/cart", shoppingCopy.cartPage)} className="relative lg:hidden" aria-label="Cart">
          <ShoppingCart size={20} />
          {count > 0 ? (
            <span className="absolute -right-2 -top-2 grid h-4 min-w-4 place-items-center rounded-full bg-[#ff4d4f] px-1 text-[10px] font-bold text-white">
              {count}
            </span>
          ) : null}
        </Link>
      </div>

      <div className="border-t border-[#f3f3f3]">
        <div className="mx-auto flex max-w-[1180px] items-center gap-2 px-4 py-2.5">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#FFC107] px-3 py-2 text-sm font-bold text-[#1a1a1a]"
            >
              <LayoutGrid size={16} /> All Categories <ChevronDown size={14} />
            </button>
            {open ? (
              <div className="absolute left-0 top-12 z-40 w-64 rounded-2xl border border-[#eee] bg-white p-2 shadow-xl">
                {categories.map((category) => (
                  <Link
                    key={category.name}
                    href={category.href}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-[#fff8e1]"
                  >
                    <category.icon size={16} /> {category.name}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
            <NavLink href="/deals" icon={onDeals ? Flame : BadgePercent} dot active={onDeals}>Deals</NavLink>
            <NavLink href="/multi-vendor" icon={Store} active={pathname === "/multi-vendor"}>Multi-Vendor</NavLink>
            <NavLink href="/rewards" icon={Gift} active={pathname === "/rewards"}>Rewards</NavLink>
            <NavLink href="/refer" icon={Share2} active={pathname === "/refer"}>Refer & Earn</NavLink>
            <Link href="/register?account=seller" className="ml-auto whitespace-nowrap rounded-full border border-[#ececec] bg-white px-4 py-2 text-sm font-semibold">
              Become a Seller
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}

function NavLink({
  href,
  children,
  dot,
  icon: Icon,
  active,
}: {
  href: string;
  children: React.ReactNode;
  dot?: boolean;
  icon?: React.ComponentType<{ size?: number | string }>;
  active?: boolean;
}) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium hover:bg-[#fff4cc] ${active ? "bg-[#FFC107] font-bold text-[#1a1a1a]" : "text-[#333]"}`}>
      {Icon ? <Icon size={15} /> : null}
      {children}
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-[#ff4d4f]" /> : null}
    </Link>
  );
}
