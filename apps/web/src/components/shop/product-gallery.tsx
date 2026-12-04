"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { WishlistButton } from "@/components/shop/wishlist-button";

export function ProductGallery({
  images,
  title,
  variantId,
}: {
  images: Array<{ url: string; alt?: string }>;
  title: string;
  variantId?: string;
}) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const shots = images.filter((image) => image.url);
  const current = shots[index];

  useEffect(() => {
    setIndex(0);
    setLoaded(false);
  }, [images]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
      if (event.key === "ArrowRight") setIndex((value) => (shots.length ? (value + 1) % shots.length : 0));
      if (event.key === "ArrowLeft") setIndex((value) => (shots.length ? (value - 1 + shots.length) % shots.length : 0));
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, shots.length]);

  function step(direction: number) {
    if (shots.length < 2) return;
    setLoaded(false);
    setIndex((value) => (value + direction + shots.length) % shots.length);
  }

  return (
    <div>
      <div className="relative grid min-h-[320px] place-items-center overflow-hidden rounded-[28px] bg-[#f7f7f7] sm:min-h-[460px]">
        <WishlistButton variantId={variantId} title={title} className="absolute right-3 top-3 z-10" />
        {current ? (
          <button type="button" onClick={() => setOpen(true)} className="group relative z-10 h-full w-full" aria-label={`View ${title} larger`}>
            {!loaded ? <span className="absolute inset-8 animate-pulse rounded-2xl bg-[#eee]" /> : null}
            <motion.img
              key={current.url}
              src={current.url}
              alt={current.alt || title}
              initial={reduce ? undefined : { opacity: 0.4 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25 }}
              ref={(node) => {
                if (node?.complete) setLoaded(true);
              }}
              onLoad={() => setLoaded(true)}
              className="kracs-zoom relative z-10 mx-auto h-[320px] w-full object-contain p-6 sm:h-[460px]"
            />
          </button>
        ) : (
          <p className="text-sm text-[#888]">Image coming soon</p>
        )}
        {shots.length > 1 ? (
          <>
            <button type="button" onClick={() => step(-1)} aria-label="Previous image" className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white shadow-sm">
              <ChevronLeft size={18} />
            </button>
            <button type="button" onClick={() => step(1)} aria-label="Next image" className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white shadow-sm">
              <ChevronRight size={18} />
            </button>
          </>
        ) : null}
      </div>
      {shots.length > 1 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {shots.map((image, imageIndex) => (
            <button
              key={image.url}
              type="button"
              onClick={() => {
                setLoaded(false);
                setIndex(imageIndex);
              }}
              aria-label={`Show image ${imageIndex + 1}`}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 bg-white ${imageIndex === index ? "border-[#f6b423]" : "border-transparent"}`}
            >
              <img src={image.url} alt="" className="h-full w-full object-contain" />
            </button>
          ))}
        </div>
      ) : null}
      <AnimatePresence>
        {open && current ? (
          <motion.div
            className="kracs-overlay fixed inset-0 z-[70] grid place-items-center bg-black/75 p-4"
            initial={reduce ? undefined : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduce ? undefined : { opacity: 0 }}
            onClick={() => setOpen(false)}
          >
            <button type="button" aria-label="Close image" className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white">
              <X size={18} />
            </button>
            <motion.img initial={reduce ? undefined : { opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.28 }} src={current.url} alt={current.alt || title} className="max-h-[86vh] max-w-[92vw] object-contain" onClick={(event) => event.stopPropagation()} />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
