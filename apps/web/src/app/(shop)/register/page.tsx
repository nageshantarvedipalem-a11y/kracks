"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { markSignedIn, resumeIntent, safeNext } from "@/lib/shopping";

function RegisterForm() {
  const router = useRouter();
  const search = useSearchParams();
  const referralCode = search.get("ref") || "";
  const account = search.get("account") === "seller" ? "SELLER" : "CUSTOMER";
  const [form, setForm] = useState({ name: "", email: "", password: "", account, businessName: "", referralCode });
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/auth/register", { method: "POST", body: JSON.stringify(form) });
      markSignedIn();
      const resumed = form.account === "CUSTOMER" ? await resumeIntent() : null;
      router.push(resumed || (form.account === "SELLER" ? "/seller" : safeNext(search.get("next")) || "/account"));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the account.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-md space-y-3">
      <h1 className="text-[30px] font-black text-[#0b1a45] sm:text-[36px]">Join KRACS</h1>
      {form.referralCode ? <p className="text-sm">Referral code <span className="font-bold">{form.referralCode}</span> will be attached to this new account.</p> : null}
      <input required placeholder="Name" className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
      <input required type="email" placeholder="Email" className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
      <input required type="password" placeholder="Password" className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
      <select className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={form.account} onChange={(event) => setForm({ ...form, account: event.target.value })}>
        <option value="CUSTOMER">I want to shop</option>
        <option value="SELLER">I want to sell</option>
      </select>
      {form.account === "SELLER" ? <input required placeholder="Business name" className="w-full rounded-2xl border border-border bg-card px-3 py-2" value={form.businessName} onChange={(event) => setForm({ ...form, businessName: event.target.value })} /> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit">Create account</Button>
    </form>
  );
}

export default function RegisterPage() {
  return <Suspense><RegisterForm /></Suspense>;
}
