"use client";

import { Suspense } from "react";
import { VendorShell } from "@/components/seller/vendor-shell";

export default function SellerLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <VendorShell>{children}</VendorShell>
    </Suspense>
  );
}
