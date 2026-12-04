"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.writeSessionCookies = writeSessionCookies;
exports.clearSessionCookies = clearSessionCookies;
exports.writeGuestCookie = writeGuestCookie;
const secure = process.env.NODE_ENV === "production";
function writeSessionCookies(res, access, refresh, roles) {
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
function clearSessionCookies(res) {
    res.clearCookie("kracs_access", { path: "/" });
    res.clearCookie("kracs_refresh", { path: "/api/v1/auth" });
    res.clearCookie("kracs_role", { path: "/" });
}
function writeGuestCookie(res, token) {
    res.cookie("kracs_guest", token, {
        httpOnly: true,
        sameSite: "lax",
        secure,
        path: "/",
        maxAge: 30 * 24 * 60 * 60 * 1000,
    });
}
//# sourceMappingURL=cookies.js.map