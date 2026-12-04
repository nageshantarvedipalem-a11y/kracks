import { Suspense } from "react";
import type { Metadata } from "next";
import { AccountDashboard } from "@/components/account/account-dashboard";

export const metadata: Metadata = {
  title: "My Account",
  description: "Orders, addresses, and privacy for your KRACS account.",
};

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-3xl bg-white" />}>
      <AccountDashboard />
    </Suspense>
  );
}
