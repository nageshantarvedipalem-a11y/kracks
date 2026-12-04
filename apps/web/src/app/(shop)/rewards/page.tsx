import type { Metadata } from "next";
import { RewardsView } from "@/components/rewards/rewards-view";

export const metadata: Metadata = {
  title: "Rewards",
  description: "Earn KRACS reward points on delivered orders and redeem them at checkout.",
};

export default function RewardsPage() {
  return <RewardsView />;
}
