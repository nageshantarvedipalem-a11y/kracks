import type { Metadata } from "next";
import { MultiVendorView } from "@/components/multi-vendor/multi-vendor-view";

export const metadata: Metadata = {
  title: "Multi-Vendor Marketplace",
  description: "Shop from many KRACS sellers in one checkout, or register to sell on the marketplace.",
};

export default function MultiVendorPage() {
  return <MultiVendorView />;
}
