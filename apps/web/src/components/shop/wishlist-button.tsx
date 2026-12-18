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

/**
 * Saving is confirmed by motion: a heart lifts off the button and flies into the Wishlist icon in the
 * header, which then pulses. Skipped when the visitor asks for reduced motion.
 */
function flyToHeader(button: HTMLElement) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const target = document.querySelector<HTMLElement>("[data-wishlist-target]");
  if (!target) return;

  const from = button.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const flier = document.createElement("span");
  flier.className = "kx-fly-heart";
  flier.setAttribute("aria-hidden", "true");
  flier.innerHTML =
    '<svg viewBox="0 0 24 24" width="22" height="22" fill="#e11d48"><path d="M12 21s-7.5-4.6-9.6-9A5.4 5.4 0 0 1 12 6.2 5.4 5.4 0 0 1 21.6 12c-2.1 4.4-9.6 9-9.6 9z"/></svg>';
  flier.style.left = `${from.left + from.width / 2}px`;
  flier.style.top = `${from.top + from.height / 2}px`;
  document.body.appendChild(flier);

  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  const animation = flier.animate(
    [
      { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
      { transform: `translate(calc(-50% + ${dx * 0.45}px), calc(-50% + ${dy * 0.45 - 70}px)) scale(1.5)`, opacity: 1, offset: 0.55 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.3)`, opacity: 0 },
    ],
    { duration: 760, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
  );
  animation.onfinish = () => {
    flier.remove();
    target.classList.remove("kx-wish-hit");
    void target.offsetWidth;
    target.classList.add("kx-wish-hit");
    window.setTimeout(() => target.classList.remove("kx-wish-hit"), 600);
  };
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
  const [burst, setBurst] = useState(0);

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
      const button = event.currentTarget as HTMLElement;
      const savedNow = await saveWishlist(variantId);
      if (savedNow === null) return;
      savedIds ??= new Set();
      if (savedNow) savedIds.add(variantId);
      else savedIds.delete(variantId);
      notify();
      if (savedNow) {
        setBurst((value) => value + 1);
        flyToHeader(button);
      }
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
      className={`relative grid h-8 w-8 place-items-center rounded-full border border-[#eceef4] bg-white shadow-sm transition active:scale-90 ${className}`}
    >
      {burst ? <span key={burst} aria-hidden="true" className="kx-wish-burst" /> : null}
      <Heart size={15} className={saved ? "kracs-heart fill-[#e11d48] text-[#e11d48]" : "text-[#b0b0b0]"} />
    </button>
  );
}
