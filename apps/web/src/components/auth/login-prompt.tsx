"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ShoppingBag, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { PhoneAuth } from "@/components/auth/phone-auth";
import { forgetIntent, markSignedIn, onLoginRequest, resumeIntent, takeFlash, type ShoppingCopy } from "@/lib/shopping";

export function LoginPrompt() {
  const reduce = useReducedMotion();
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();
  const [copy, setCopy] = useState<ShoppingCopy | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => onLoginRequest((next) => {
    setCopy(next);
  }), [pathname, search]);

  useEffect(() => {
    function show() {
      const message = takeFlash();
      if (!message) return;
      setNotice(message);
      window.setTimeout(() => setNotice(""), 3200);
    }
    show();
    window.addEventListener("kracs-toast", show);
    return () => window.removeEventListener("kracs-toast", show);
  }, [pathname, search]);

  useEffect(() => {
    if (!copy) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [copy]);

  function close() {
    forgetIntent();
    setCopy(null);
  }

  async function signedIn() {
    markSignedIn();
    const resumed = await resumeIntent();
    setCopy(null);
    const message = takeFlash();
    if (message) setNotice(message);
    if (resumed) router.push(resumed);
    router.refresh();
  }

  return (
    <>
      <AnimatePresence>
        {notice ? (
          <motion.p
            role="status"
            initial={reduce ? undefined : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0 }}
            className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#1a1a1a] px-4 py-2 text-sm font-semibold text-white shadow-lg"
          >
            {notice}
          </motion.p>
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {copy ? (
          <motion.div
            className="fixed inset-0 z-[80] grid place-items-end bg-black/45 p-4 sm:place-items-center"
            initial={reduce ? undefined : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduce ? undefined : { opacity: 0 }}
            onMouseDown={close}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="login-prompt-title"
              initial={reduce ? undefined : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: 12 }}
              transition={{ duration: 0.2 }}
              onMouseDown={(event) => event.stopPropagation()}
              className="w-full max-w-md rounded-[28px] bg-white p-6 text-[#1a1a1a] shadow-[0_24px_60px_rgba(0,0,0,0.18)]"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#fff4cc] text-[#8a6500]">
                  <ShoppingBag size={20} />
                </span>
                <button type="button" onClick={close} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-[#666] hover:bg-[#f6f6f6]">
                  <X size={18} />
                </button>
              </div>
              <h2 id="login-prompt-title" className="mt-4 text-2xl font-black leading-tight">{copy.title}</h2>
              <p className="mt-2 text-sm leading-6 text-[#5c5344]">{copy.body}</p>
              <div className="mt-5">
                <PhoneAuth embedded onSuccess={signedIn} />
              </div>
              <button type="button" onClick={close} className="mt-2 min-h-11 w-full rounded-full px-5 py-3 text-sm font-bold text-[#5c5344] hover:bg-[#fafafa]">
                Continue Browsing
              </button>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
