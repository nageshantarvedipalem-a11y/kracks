"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { inr } from "@/lib/format";
import type { CheckoutResult } from "@kracs/types";

interface Account {
  customer: { addresses: Array<{ id: string; label: string; line1: string; city: string; pincode: string }>; rewards: { balance: number } | null } | null;
}

export default function CheckoutPage() {
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [addressId, setAddressId] = useState("");
  const [method, setMethod] = useState<"COD" | "ONLINE">("COD");
  const [points, setPoints] = useState(0);
  const [quote, setQuote] = useState<{ cart: { grandTotalPaise: number; discountPaise: number; deliveryPaise: number }; message: string | null; serviceable: boolean } | null>(null);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<CheckoutResult | null>(null);
  const [form, setForm] = useState({ line1: "", city: "Bengaluru", state: "Karnataka", pincode: "560001", phone: "" });

  useEffect(() => {
    api<Account>("/account").then((data) => {
      setAccount(data);
      setAddressId(data.customer?.addresses[0]?.id || "");
    }).catch(() => setError("Sign in before checkout."));
  }, []);

  function payload() {
    return addressId
      ? { addressId, paymentMethod: method, rewardPoints: points }
      : { address: { ...form, isDefault: true }, paymentMethod: method, rewardPoints: points };
  }

  async function refreshQuote(event?: FormEvent) {
    event?.preventDefault();
    setError("");
    try {
      setQuote(await api("/checkout/quote", { method: "POST", body: JSON.stringify(payload()) }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not price this order.");
    }
  }

  async function place() {
    setError("");
    try {
      const placed = await api<CheckoutResult>("/checkout", { method: "POST", body: JSON.stringify(payload()) });
      setOrder(placed);
      if (placed.paymentMethod === "COD") router.push(`/account/orders/${placed.orderId}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Checkout failed.");
    }
  }

  async function pay() {
    if (!order) return;
    if (order.mock) {
      const result = await api<{ orderId: string }>("/payments/mock-capture", { method: "POST", body: JSON.stringify({ orderId: order.orderId }) });
      router.push(`/account/orders/${result.orderId}`);
      return;
    }
    setError("Razorpay Checkout needs the live key. The order is waiting for a verified payment.");
  }

  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-[30px] font-black text-[#0b1a45] sm:text-[36px]">Checkout</h1>
      <p className="mt-2 text-sm text-[var(--muted-foreground)]">Totals are calculated again on the server. The amounts on this page are only a preview.</p>
      {account?.customer?.addresses?.length ? (
        <label className="mt-6 block text-sm">
          Address
          <select className="mt-1 w-full rounded-2xl border border-border bg-card px-3 py-2" value={addressId} onChange={(event) => setAddressId(event.target.value)}>
            {account.customer.addresses.map((address) => (
              <option key={address.id} value={address.id}>{address.label}: {address.line1}, {address.city} {address.pincode}</option>
            ))}
          </select>
        </label>
      ) : (
        <form className="mt-6 grid gap-3" onSubmit={refreshQuote}>
          {(["line1", "city", "state", "pincode", "phone"] as const).map((field) => (
            <input key={field} required placeholder={field} value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })} className="rounded-2xl border border-border bg-card px-3 py-2" />
          ))}
        </form>
      )}
      <div className="mt-4 flex gap-3 text-sm">
        <label><input type="radio" checked={method === "COD"} onChange={() => setMethod("COD")} /> Cash on delivery</label>
        <label><input type="radio" checked={method === "ONLINE"} onChange={() => setMethod("ONLINE")} /> Pay online</label>
      </div>
      <label className="mt-4 block text-sm">
        Reward points ({account?.customer?.rewards?.balance ?? 0} available)
        <input type="number" min={0} value={points} onChange={(event) => setPoints(Number(event.target.value))} className="mt-1 w-full rounded-2xl border border-border bg-card px-3 py-2" />
      </label>
      <Button className="mt-4" variant="ghost" onClick={() => refreshQuote()}>Update total</Button>
      {quote ? (
        <div className="mt-4 rounded-2xl bg-muted p-4 text-sm">
          <p>Delivery {inr(quote.cart.deliveryPaise)} · Discount {inr(quote.cart.discountPaise)}</p>
          <p className="mt-1 text-lg">To pay {inr(quote.cart.grandTotalPaise)}</p>
          {!quote.serviceable ? <p>{quote.message}</p> : null}
        </div>
      ) : null}
      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
      {!order ? <Button className="mt-4" onClick={place}>Place order</Button> : null}
      {order?.paymentMethod === "ONLINE" ? <Button className="mt-4" onClick={pay}>{order.mock ? "Simulate payment" : "Pay with Razorpay"}</Button> : null}
    </div>
  );
}
