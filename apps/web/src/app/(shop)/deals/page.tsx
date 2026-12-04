import { Suspense } from "react";
import type { Metadata } from "next";
import { RouteLoading } from "@/components/motion/route-loading";
import { DealsLoader } from "./deals-loader";

export const metadata: Metadata = {
  title: "Deals of the Day",
  description: "Flash sales and multi-seller deals on KRACS. Filter by category, price, and brand.",
};

export default function DealsPage() {
  return (
    <Suspense fallback={<RouteLoading />}>
      <DealsLoader />
    </Suspense>
  );
}
