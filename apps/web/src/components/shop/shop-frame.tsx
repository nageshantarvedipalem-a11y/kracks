"use client";

import { usePathname } from "next/navigation";

export function ShopFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (path === "/" || path === "/deals" || path === "/multi-vendor" || path === "/rewards" || path === "/refer" || path === "/buy-later") return <div className="pb-8">{children}</div>;
  return <div className="mx-auto max-w-[1180px] px-4 py-8">{children}</div>;
}
