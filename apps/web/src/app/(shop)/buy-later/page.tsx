import type { Metadata } from "next";
import { BuyLaterView } from "@/components/buy-later/buy-later-view";

export const metadata: Metadata = {
  title: "Buy Later",
  description: "See how KRACS Buy Later will work once a financing provider is connected. No spending limit is shown until one is approved.",
};

export default function BuyLaterPage() {
  return <BuyLaterView />;
}
