import Link from "next/link";
import { BrandLogo } from "@/components/shop/brand-logo";
import { shopMenu } from "@/lib/shop-menu";

export function Footer() {
  return (
    <footer className="bg-[#0b1a45] text-white">
      <div className="mx-auto grid max-w-[1280px] gap-8 px-4 py-10 sm:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <BrandLogo />
          <p className="mt-4 max-w-sm text-sm leading-6 text-white/70">
            Kitchen hacks and life hacks from many trusted sellers. One checkout, and each seller ships their own share.
          </p>
        </div>
        <nav aria-label="Shop" className="grid content-start gap-2 text-sm">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#ffc928]">Shop</p>
          {shopMenu.slice(1).map((item) => (
            <Link key={item.name} href={item.href} className="text-white/80 hover:text-[#ffc928]">{item.name}</Link>
          ))}
        </nav>
        <nav aria-label="Help" className="grid content-start gap-2 text-sm">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#ffc928]">Help</p>
          <Link href="/account" className="text-white/80 hover:text-[#ffc928]">My Account</Link>
          <Link href="/account/support" className="text-white/80 hover:text-[#ffc928]">Customer Support</Link>
          <Link href="/register?account=seller" className="text-white/80 hover:text-[#ffc928]">Become a Seller</Link>
          <Link href="/terms" className="text-white/80 hover:text-[#ffc928]">Terms</Link>
          <Link href="/privacy" className="text-white/80 hover:text-[#ffc928]">Privacy</Link>
        </nav>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-white/55">© {new Date().getFullYear()} KRACS. All rights reserved.</div>
    </footer>
  );
}
