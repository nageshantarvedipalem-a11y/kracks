"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Gift, HelpCircle, LogOut, MapPin, Package, Shield, UserRound } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { api } from "@/lib/api";
import { markSignedOut } from "@/lib/shopping";

interface Profile {
  user: { name: string; phone: string | null };
}

const items = [
  { href: "/account?tab=orders", label: "My Orders", icon: Package },
  { href: "/account?tab=addresses", label: "Saved Addresses", icon: MapPin },
  { href: "/account?tab=prescriptions", label: "My Prescriptions", icon: FileText },
  { href: "/account?tab=gifts", label: "E-Gift Cards", icon: Gift },
  { href: "/account/support", label: "FAQ's", icon: HelpCircle },
  { href: "/account?tab=privacy", label: "Account Privacy", icon: Shield },
];

export function formatPhone(phone: string | null | undefined) {
  const digits = (phone || "").replace(/\D/g, "");
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  return phone || "";
}

export function AccountMenu({ compact = false }: { compact?: boolean }) {
  const reduce = useReducedMotion();
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        setConfirm(false);
      }
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  async function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    if (!profile) {
      try {
        setProfile(await api<Profile>("/account"));
      } catch {
        router.push("/login");
        return;
      }
    }
    setOpen(true);
  }

  async function logout() {
    setPending(true);
    try {
      await api("/auth/logout", { method: "POST" });
      markSignedOut();
      window.location.href = "/";
    } catch {
      setPending(false);
    }
  }

  return (
    <div ref={root} className="relative">
      {/* compact = the shop header, where this sits next to Wishlist and Cart and must match them. */}
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={toggle}
        className={
          compact
            ? "kx-icon flex min-w-11 flex-col items-center gap-1 rounded-xl px-2 py-1 text-[13px] font-medium text-white/95 hover:text-[#ffc928]"
            : "flex flex-col items-center gap-1 text-[13px] font-medium text-[#3a3a3a]"
        }
      >
        <UserRound size={compact ? 24 : 18} />
        {compact ? <span className="hidden whitespace-nowrap sm:block">Account</span> : "My Account"}
      </button>
      <AnimatePresence>
        {open && profile ? (
          <motion.div
            role="menu"
            initial={reduce ? undefined : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="absolute right-0 top-full z-50 mt-2 w-[260px] overflow-hidden rounded-b-2xl rounded-t-xl border border-[#eee] bg-white text-[#333] shadow-[0_16px_40px_rgba(0,0,0,0.12)]"
          >
            <div className="border-b border-[#eceef4] px-4 py-3">
              <p className="text-sm font-bold">My Account</p>
              <p className="mt-0.5 text-xs text-[#777]">{formatPhone(profile.user.phone) || "No mobile number saved"}</p>
            </div>
            <div className="py-1">
              {items.map((item) => (
                <Link key={item.label} href={item.href} role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-[#f5f6fa]">
                  <item.icon size={16} className="text-[#666]" />
                  {item.label}
                </Link>
              ))}
              <button type="button" role="menuitem" onClick={() => setConfirm(true)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-[#b42318] hover:bg-[#fff5f5]">
                <LogOut size={16} /> Log Out
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {confirm ? (
        <div className="kracs-overlay fixed inset-0 z-[60] grid place-items-center bg-black/30 px-4" role="dialog" aria-modal="true" aria-labelledby="logout-title">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 id="logout-title" className="text-lg font-bold">Log out of KRACS?</h2>
            <p className="mt-1 text-sm text-[#666]">You can sign in again with the same account.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirm(false)} className="rounded-full px-4 py-2 text-sm font-semibold">Cancel</button>
              <button type="button" disabled={pending} onClick={logout} className="rounded-full bg-[#0b1a45] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{pending ? "Signing out…" : "Log out"}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
