"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useRouteParam } from "@/lib/route-param";

export function ReferralRedirect() {
  const code = useRouteParam("code", 1);
  const router = useRouter();
  useEffect(() => {
    if (code) router.replace(`/register?ref=${encodeURIComponent(code)}`);
  }, [code, router]);
  return <p className="mx-auto max-w-[1180px] p-6 text-sm">Opening your invite…</p>;
}
