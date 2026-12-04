import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const customerPaths = ["/cart", "/checkout", "/wishlist", "/account", "/my-account"];

export function middleware(request: NextRequest) {
  const roles = request.cookies.get("kracs_role")?.value ?? "";
  const path = request.nextUrl.pathname;
  const login = new URL("/login", request.url);
  login.searchParams.set("next", `${path}${request.nextUrl.search}`);
  if (customerPaths.some((item) => path === item || path.startsWith(`${item}/`)) && !request.cookies.get("kracs_access")) {
    return NextResponse.redirect(login);
  }
  if (path.startsWith("/seller") && !roles.includes("SELLER") && !roles.includes("SUPER_ADMIN")) {
    return NextResponse.redirect(login);
  }
  if (path.startsWith("/admin")) {
    if (!request.cookies.get("kracs_access")) return NextResponse.redirect(login);
    if (!roles.includes("ADMIN_STAFF") && !roles.includes("SUPER_ADMIN")) {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }
  }
  return NextResponse.next();
}

export const config = { matcher: ["/seller/:path*", "/admin", "/admin/:path*", "/cart", "/checkout", "/wishlist", "/account", "/account/:path*", "/my-account"] };
