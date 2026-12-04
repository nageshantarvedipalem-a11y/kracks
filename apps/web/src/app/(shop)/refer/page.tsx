import type { Metadata } from "next";
import { ReferView } from "@/components/refer/refer-view";

export const metadata: Metadata = {
  title: "Refer & Earn",
  description: "Invite friends to KRACS and earn reward points when their first order is delivered.",
};

export default function ReferPage() {
  return <ReferView />;
}
