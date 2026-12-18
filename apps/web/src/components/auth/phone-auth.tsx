"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { ShoppingBag } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { api } from "@/lib/api";

type Step = "phone" | "code" | "staff";

type OtpResponse = {
  sent: boolean;
  delivery: "sms" | "development";
  retryAfter: number;
  masked: string;
  devCode?: string;
};

export function PhoneAuth({
  embedded = false,
  startAsStaff = false,
  onSuccess,
}: {
  embedded?: boolean;
  startAsStaff?: boolean;
  onSuccess: () => Promise<void> | void;
}) {
  const [step, setStep] = useState<Step>(startAsStaff ? "staff" : "phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [masked, setMasked] = useState("");
  const [devCode, setDevCode] = useState("");
  const [wait, setWait] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setInterval(() => setWait((current) => (current > 0 ? current - 1 : 0)), 1000);
    return () => window.clearInterval(timer);
  }, [wait]);

  function national() {
    return phone.replace(/\D/g, "").slice(0, 10);
  }

  async function sendCode(event?: FormEvent) {
    event?.preventDefault();
    const mobile = national();
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await api<OtpResponse>("/auth/otp/request", { method: "POST", body: JSON.stringify({ phone: mobile }) });
      setMasked(result.masked);
      setDevCode(result.delivery === "development" ? result.devCode || "" : "");
      setDigits(Array(6).fill(""));
      setWait(result.retryAfter || 30);
      setStep("code");
      window.setTimeout(() => boxes.current[0]?.focus(), 50);
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We could not send a code.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function fillCode(value: string, start: number) {
    const incoming = value.replace(/\D/g, "").slice(0, 6 - start);
    if (!incoming) return;
    const next = [...digits];
    incoming.split("").forEach((character, offset) => {
      next[start + offset] = character;
    });
    setDigits(next);
    const focusAt = Math.min(5, start + incoming.length);
    boxes.current[focusAt]?.focus();
  }

  async function verify(event?: FormEvent, code = digits.join("")) {
    event?.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api("/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ phone: national(), code, ...(name.trim().length >= 2 ? { name: name.trim() } : {}) }),
      });
      await onSuccess();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "That code could not be verified.");
    } finally {
      setBusy(false);
    }
  }

  async function staffSignIn(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      await onSuccess();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={embedded ? "" : "mx-auto w-full max-w-md rounded-[28px] bg-white p-6 shadow-[0_18px_50px_rgba(80,60,0,0.08)] sm:p-8"}>
      {!embedded && step !== "staff" ? (
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#ffc928] text-[#0b1a45]">
            <ShoppingBag size={22} />
          </span>
          <span className="text-lg font-black tracking-tight">KRACS</span>
        </div>
      ) : null}

      <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={step}
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduce ? undefined : { opacity: 0, y: -6 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      >
      {step === "phone" ? (
        <form onSubmit={sendCode} className={embedded ? "" : "mt-6"}>
          {embedded ? null : (
            <>
              <h1 className="text-3xl font-black tracking-tight text-[#0b1a45]">Welcome to KRACS!</h1>
              <p className="mt-2 text-sm leading-6 text-[#5b6478]">Enter your mobile number to continue shopping.</p>
            </>
          )}
          <label className="mt-6 block text-xs font-bold text-[#3d3424]" htmlFor="kracs-phone">Mobile number</label>
          <div className="mt-2 flex overflow-hidden rounded-2xl border border-[#ead9a4] bg-[#fffdf6] shadow-sm focus-within:ring-2 focus-within:ring-[#f5b400]">
            <label className="sr-only" htmlFor="kracs-country">Country</label>
            <select id="kracs-country" defaultValue="+91" className="bg-transparent px-3 text-sm font-semibold outline-none">
              <option value="+91">India +91</option>
            </select>
            <input
              id="kracs-phone"
              value={phone}
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={10}
              placeholder="10-digit mobile number"
              onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))}
              className="h-12 min-w-0 flex-1 bg-transparent pr-3 text-base outline-none"
            />
          </div>
          <label className="mt-4 block text-xs font-bold text-[#3d3424]" htmlFor="kracs-name">Name, for a first visit</label>
          <input
            id="kracs-name"
            value={name}
            autoComplete="name"
            placeholder="Optional if you already shop with us"
            onChange={(event) => setName(event.target.value)}
            className="mt-2 h-12 w-full rounded-2xl border border-[#ead9a4] bg-[#fffdf6] px-3 text-base outline-none focus:ring-2 focus:ring-[#f5b400]"
          />
          {error ? <p className="mt-3 text-sm font-medium text-[#b42318]" role="alert">{error}</p> : null}
          <button type="submit" disabled={busy} className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-full bg-[#f5b400] text-sm font-bold text-[#0b1a45] transition hover:bg-[#ffb300] disabled:opacity-60">
            {busy ? "Please wait…" : "Continue"}
          </button>
        </form>
      ) : null}

      {step === "code" ? (
        <form onSubmit={(event) => void verify(event)} className="mt-6">
          <h1 className="text-3xl font-black tracking-tight text-[#0b1a45]">Verify your mobile number.</h1>
          <p className="mt-2 text-sm leading-6 text-[#5b6478]">Enter the 6-digit OTP sent to {masked || `+91 ${national()}`}.</p>
          <div className="mt-6 flex justify-between gap-2">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(node) => { boxes.current[index] = node; }}
                value={digit}
                inputMode="numeric"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                aria-label={`Digit ${index + 1}`}
                maxLength={6}
                onChange={(event) => fillCode(event.target.value, index)}
                onKeyDown={(event) => {
                  if (event.key === "Backspace" && !digits[index] && index > 0) {
                    const next = [...digits];
                    next[index - 1] = "";
                    setDigits(next);
                    boxes.current[index - 1]?.focus();
                  }
                }}
                onPaste={(event) => {
                  event.preventDefault();
                  fillCode(event.clipboardData.getData("text"), 0);
                }}
                className={`h-12 w-11 rounded-2xl border bg-[#fffdf6] text-center text-lg font-bold outline-none transition-[border-color,box-shadow] duration-200 focus:border-[#f5b400] focus:ring-2 focus:ring-[#f5b400] sm:w-12 ${digit ? "border-[#f5b400]" : "border-[#ead9a4]"}`}
              />
            ))}
          </div>
          {devCode ? (
            <p className="mt-4 rounded-2xl bg-[#fff4cc] px-3 py-2 text-sm text-[#6a4b00]" role="status">
              SMS is not configured in this environment. Development code: {devCode}
            </p>
          ) : null}
          {error ? <p className="mt-3 text-sm font-medium text-[#b42318]" role="alert">{error}</p> : null}
          {notice ? <p className="mt-3 text-sm font-medium text-[#067647]" role="status">{notice}</p> : null}
          <button type="submit" disabled={busy} className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-full bg-[#f5b400] text-sm font-bold text-[#0b1a45] transition hover:bg-[#ffb300] disabled:opacity-60">
            {busy ? "Please wait…" : "Verify & Login"}
          </button>
          <div className="mt-4 flex items-center justify-between text-sm font-semibold">
            <button
              type="button"
              disabled={wait > 0 || busy}
              onClick={async () => {
                const sent = await sendCode();
                if (sent) setNotice("A new code was requested.");
              }}
              className="text-[#8a5a00] disabled:text-[#b7a98a]"
            >
              {wait > 0 ? `Resend code in ${wait}s` : "Resend code"}
            </button>
            <button type="button" onClick={() => { setStep("phone"); setError(""); setNotice(""); }} className="text-[#5b6478]">
              Change number
            </button>
          </div>
        </form>
      ) : null}

      {step === "staff" ? (
        <form onSubmit={staffSignIn} className="mt-2">
          <h1 className="text-3xl font-black tracking-tight">Seller or staff sign in</h1>
          <p className="mt-2 text-sm leading-6 text-[#5b6478]">Customers sign in with a mobile code. This form is for seller and staff accounts.</p>
          {/* Dev builds only. A hostname check would still leave the password sitting in the
              production bundle; this constant is substituted at build time, so the whole branch is
              dropped from the deployed JavaScript. The live page used to hand any visitor a working
              seller login. */}
          {process.env.NODE_ENV !== "production" ? (
            <p className="mt-2 rounded-xl bg-[#f5f6fa] px-3 py-2 text-xs leading-5 text-[#5b6478]">
              Demo seed: admin@kracs.test · mira@kracs.test · password Kracs@12345
            </p>
          ) : null}
          <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="username" placeholder="Email" className="mt-5 h-12 w-full rounded-2xl border border-[#ead9a4] px-3 outline-none focus:ring-2 focus:ring-[#f5b400]" />
          <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete="current-password" placeholder="Password" className="mt-3 h-12 w-full rounded-2xl border border-[#ead9a4] px-3 outline-none focus:ring-2 focus:ring-[#f5b400]" />
          {error ? <p className="mt-3 text-sm font-medium text-[#b42318]" role="alert">{error}</p> : null}
          <button type="submit" disabled={busy} className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-full bg-[#0b1a45] text-sm font-bold text-white disabled:opacity-60">
            {busy ? "Please wait…" : "Sign in"}
          </button>
        </form>
      ) : null}
      </motion.div>
      </AnimatePresence>

      <p className="mt-6 text-center text-xs leading-5 text-[#8a8172]">
        By continuing you agree to the <Link href="/terms" className="font-semibold underline">Terms</Link> and <Link href="/privacy" className="font-semibold underline">Privacy Policy</Link>.
      </p>
      {!embedded ? (
        <button type="button" onClick={() => { setStep(step === "staff" ? "phone" : "staff"); setError(""); }} className="mt-3 w-full text-center text-sm font-semibold text-[#5b6478] underline">
          {step === "staff" ? "Use a mobile number" : "Seller or staff sign in"}
        </button>
      ) : null}
    </div>
  );
}
