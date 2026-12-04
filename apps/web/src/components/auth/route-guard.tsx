"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

// Client-side version of the old middleware.ts redirects, so the site can be served as static files.
// It only decides where to send people; the API still enforces every permission.

const customerPaths = ["/cart", "/checkout", "/wishlist", "/account", "/my-account"];

function cookie(name: string) {
  const match = document.cookie.split("; ").find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : "";
}

export function RouteGuard() {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    const path = window.location.pathname.replace(/\/$/, "") || "/";
    // kracs_access is httpOnly; kracs_role is readable and lives as long as the session.
    const roles = cookie("kracs_role");
    const signedIn = roles !== "";
    const login = `/login?next=${encodeURIComponent(path + window.location.search)}`;
    if (customerPaths.some((item) => path === item || path.startsWith(`${item}/`)) && !signedIn) {
      router.replace(login);
    } else if (path.startsWith("/seller") && !roles.includes("SELLER") && !roles.includes("SUPER_ADMIN")) {
      router.replace(login);
    } else if (path.startsWith("/admin")) {
      if (!signedIn) router.replace(login);
      else if (!roles.includes("ADMIN_STAFF") && !roles.includes("SUPER_ADMIN")) router.replace("/unauthorized");
    }
  }, [pathname, router]);
  return null;
}
