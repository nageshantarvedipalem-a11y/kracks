import type { Response } from "express";

const secure = process.env.NODE_ENV === "production";

export function writeSessionCookies(res: Response, access: string, refresh: string, roles: string[]) {
  res.cookie("kracs_access", access, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 15 * 60 * 1000 });
  res.cookie("kracs_refresh", refresh, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/api/v1/auth",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
  res.cookie("kracs_role", roles.join(","), { httpOnly: false, sameSite: "lax", secure, path: "/", maxAge: 30 * 24 * 60 * 60 * 1000 });
}

export function clearSessionCookies(res: Response) {
  res.clearCookie("kracs_access", { path: "/" });
  res.clearCookie("kracs_refresh", { path: "/api/v1/auth" });
  res.clearCookie("kracs_role", { path: "/" });
}

export function writeGuestCookie(res: Response, token: string) {
  res.cookie("kracs_guest", token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}
