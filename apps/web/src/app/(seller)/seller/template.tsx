"use client";

import { PageTransition } from "@/components/motion/page-transition";

export default function SellerTemplate({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
