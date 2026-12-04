import { createApiClient } from "@kracs/api-client";

export const API_ORIGIN = process.env.API_INTERNAL_URL || "http://127.0.0.1:4000";

export async function serverGet<T>(path: string, cookie?: string): Promise<T> {
  const response = await fetch(`${API_ORIGIN}/api/v1${path}`, {
    headers: cookie ? { cookie } : undefined,
    cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error?.message || "The shop could not be loaded.");
  }
  return response.json() as Promise<T>;
}

const browser = createApiClient({ baseUrl: "/api/v1", credentials: "include" });

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    return await browser.request<T>(path, init);
  } catch (error) {
    const status = error && typeof error === "object" && "status" in error ? Number(error.status) : 0;
    if (status === 401 && !path.startsWith("/auth/")) {
      try {
        const refreshed = await fetch("/api/v1/auth/refresh", { method: "POST", credentials: "include" });
        if (refreshed.ok) return browser.request<T>(path, init);
      } catch {
        throw new Error("The server could not be reached. Reload this page.");
      }
    }
    if (error instanceof TypeError) throw new Error("The server could not be reached. Reload this page.");
    throw error;
  }
}
