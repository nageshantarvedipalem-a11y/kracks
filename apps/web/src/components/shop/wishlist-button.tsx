"use client";

import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { api } from "@/lib/api";
import { saveWishlist } from "@/lib/shopping";

const listeners = new Set<(ids: Set<string>) => void>();
let savedIds: Set<string> | null = null;
let loading: Promise<void> | null = null;

function notify() {
  const next = savedIds ?? new Set<string>();
  listeners.forEach((listener) => listener(next));
}

function loadSaved() {
  if (savedIds) return Promise.resolve();
  if (!loading) {
    loading = api<Array<{ variantId: string }>>("/wishlist")
      .then((items) => {
        savedIds = new Set(items.map((item) => item.variantId));
      })
      .catch(() => {
        savedIds = new Set();
        loading = null;
      })
      .then(notify);
  }
  return loading;
}

export function WishlistButton({
  variantId,
  title,
  className = "",
}: {
  variantId?: string | null;
  title: string;
  className?: string;
}) {
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const apply = (ids: Set<string>) => setSaved(Boolean(variantId && ids.has(variantId)));
    listeners.add(apply);
    void loadSaved().then(() => savedIds && apply(savedIds));
    function onWishlist(event: Event) {
      const detail = (event as CustomEvent<{ variantId: string; saved: boolean }>).detail;
      if (!detail) {
        savedIds = null;
        loading = null;
        void loadSaved().then(() => savedIds && apply(savedIds));
        return;
      }
      savedIds ??= new Set();
      if (detail.saved) savedIds.add(detail.variantId);
      else savedIds.delete(detail.variantId);
      apply(savedIds);
    }
    window.addEventListener("kracs-wishlist", onWishlist);
    window.addEventListener("kracs-auth", onWishlist);
    return () => {
      listeners.delete(apply);
      window.removeEventListener("kracs-wishlist", onWishlist);
      window.removeEventListener("kracs-auth", onWishlist);
    };
  }, [variantId]);

  async function toggle(event: React.MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (!variantId) return;
    try {
      const savedNow = await saveWishlist(variantId);
      if (savedNow === null) return;
      savedIds ??= new Set();
      if (savedNow) savedIds.add(variantId);
      else savedIds.delete(variantId);
      notify();
    } catch {
      return;
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${title} from wishlist` : `Save ${title} to wishlist`}
      className={`grid h-8 w-8 place-items-center rounded-full border border-[#f0f0f0] bg-white shadow-sm transition active:scale-90 ${className}`}
    >
      <Heart size={15} className={saved ? "kracs-heart fill-[#e11d48] text-[#e11d48]" : "text-[#b0b0b0]"} />
    </button>
  );
}
