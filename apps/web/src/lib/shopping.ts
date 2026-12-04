import { api } from "@/lib/api";

export type ShoppingCopy = { title: string; body: string };

export const shoppingCopy = {
  cart: {
    title: "Login to Add to Cart",
    body: "Sign in to add this product to your shopping cart.",
  },
  wishlist: {
    title: "Login to Save Your Favourite Products",
    body: "Create an account or log in to save products to your wishlist.",
  },
  buy: {
    title: "Login to Continue Your Purchase",
    body: "Log in to proceed with purchasing this product.",
  },
  checkout: {
    title: "Login to Complete Your Order",
    body: "Sign in to manage your delivery details and complete your purchase.",
  },
  cartPage: {
    title: "Login to Continue Shopping",
    body: "Please log in or create your KRACS account to add products to your cart and enjoy a seamless shopping experience.",
  },
  login: {
    title: "Welcome to KRACS!",
    body: "Enter your mobile number to continue shopping.",
  },
} as const;

type ShoppingIntent =
  | { kind: "cart" | "buy" | "wishlist"; variantId: string; quantity: number }
  | { kind: "visit"; href: string };

const INTENT = "kracs_intent";
const FLASH = "kracs_flash";

let session: "unknown" | "in" | "out" = "unknown";
let sessionRequest: Promise<boolean> | null = null;
let opener: ((copy: ShoppingCopy) => void) | null = null;

export function onLoginRequest(listener: (copy: ShoppingCopy) => void) {
  opener = listener;
  return () => {
    if (opener === listener) opener = null;
  };
}

export function requestLogin(copy: ShoppingCopy) {
  opener?.(copy);
}

function publish(next: "in" | "out") {
  session = next;
  sessionRequest = Promise.resolve(next === "in");
  localStorage.setItem("kracs_session", next);
  window.dispatchEvent(new Event("kracs-auth"));
}

export function markSignedIn() {
  publish("in");
}

export function markSignedOut() {
  publish("out");
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== "kracs_session") return;
    session = "unknown";
    sessionRequest = null;
    window.dispatchEvent(new Event("kracs-auth"));
  });
}

export function signedIn() {
  if (session !== "unknown" && sessionRequest) return sessionRequest;
  sessionRequest = api("/auth/me")
    .then(() => {
      session = "in";
      return true;
    })
    .catch(() => {
      session = "out";
      return false;
    });
  return sessionRequest;
}

function statusOf(error: unknown) {
  return error && typeof error === "object" && "status" in error ? Number(error.status) : 0;
}

function note(message: string) {
  sessionStorage.setItem(FLASH, message);
  window.dispatchEvent(new Event("kracs-toast"));
}

function guestOrNoShopper(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  return statusOf(error) === 401 || message === "Sign in to save items.";
}

function safeVariant(variantId: string) {
  return /^[a-zA-Z0-9_-]{8,80}$/.test(variantId);
}

export function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.includes("://")) return null;
  return value;
}

function remember(intent: ShoppingIntent) {
  sessionStorage.setItem(INTENT, JSON.stringify(intent));
}

export function forgetIntent() {
  sessionStorage.removeItem(INTENT);
}

export function takeFlash() {
  const message = sessionStorage.getItem(FLASH);
  if (message) sessionStorage.removeItem(FLASH);
  return message;
}

async function hold(intent: ShoppingIntent, copy: ShoppingCopy) {
  if (await signedIn()) return false;
  remember(intent);
  requestLogin(copy);
  return true;
}

export async function addToCart(variantId: string, quantity = 1) {
  const amount = Math.min(10, Math.max(1, quantity));
  if (!safeVariant(variantId)) throw new Error("That product could not be added.");
  if (await hold({ kind: "cart", variantId, quantity: amount }, shoppingCopy.cart)) return false;
  try {
    await api("/cart/items", { method: "POST", body: JSON.stringify({ variantId, quantity: amount }) });
    window.dispatchEvent(new Event("kracs-cart"));
    return true;
  } catch (error) {
    if (statusOf(error) === 401) {
      markSignedOut();
      remember({ kind: "cart", variantId, quantity: amount });
      requestLogin(shoppingCopy.cart);
      return false;
    }
    if (guestOrNoShopper(error)) {
      note("Use a customer account to shop.");
      return false;
    }
    throw error;
  }
}

export async function buyNow(variantId: string, quantity = 1) {
  const amount = Math.min(10, Math.max(1, quantity));
  if (!safeVariant(variantId)) throw new Error("That product could not be purchased.");
  if (await hold({ kind: "buy", variantId, quantity: amount }, shoppingCopy.buy)) return false;
  try {
    await api("/cart/items", { method: "POST", body: JSON.stringify({ variantId, quantity: amount }) });
  } catch (error) {
    if (statusOf(error) === 401) {
      markSignedOut();
      remember({ kind: "buy", variantId, quantity: amount });
      requestLogin(shoppingCopy.buy);
      return false;
    }
    if (guestOrNoShopper(error)) {
      note("Use a customer account to shop.");
      return false;
    }
    throw error;
  }
  window.dispatchEvent(new Event("kracs-cart"));
  window.location.assign("/checkout");
  return true;
}

export async function saveWishlist(variantId: string) {
  if (!safeVariant(variantId)) return null;
  if (await hold({ kind: "wishlist", variantId, quantity: 1 }, shoppingCopy.wishlist)) return null;
  try {
    const result = await api<{ saved: boolean }>("/wishlist", { method: "POST", body: JSON.stringify({ variantId }) });
    window.dispatchEvent(new CustomEvent("kracs-wishlist", { detail: { variantId, saved: result.saved } }));
    return result.saved;
  } catch (error) {
    if (statusOf(error) === 401) {
      markSignedOut();
      remember({ kind: "wishlist", variantId, quantity: 1 });
      requestLogin(shoppingCopy.wishlist);
      return null;
    }
    if (guestOrNoShopper(error)) {
      note("Use a customer account to save products.");
      return null;
    }
    return null;
  }
}

export async function openPrivate(href: string, copy: ShoppingCopy) {
  const next = safeNext(href);
  if (!next) return;
  if (await signedIn()) {
    window.location.assign(next);
    return;
  }
  remember({ kind: "visit", href: next });
  requestLogin(copy);
}

export async function resumeIntent() {
  const raw = sessionStorage.getItem(INTENT);
  if (!raw) return null;
  sessionStorage.removeItem(INTENT);
  let intent: ShoppingIntent;
  try {
    intent = JSON.parse(raw) as ShoppingIntent;
  } catch {
    return null;
  }
  if (intent.kind === "visit") return safeNext(intent.href);
  if (!safeVariant(intent.variantId)) return null;
  const quantity = Math.min(10, Math.max(1, Number(intent.quantity) || 1));
  try {
    if (intent.kind === "wishlist") {
      await api("/wishlist", { method: "POST", body: JSON.stringify({ variantId: intent.variantId }) });
      sessionStorage.setItem(FLASH, "Saved to your wishlist.");
      return null;
    }
    await api("/cart/items", { method: "POST", body: JSON.stringify({ variantId: intent.variantId, quantity }) });
    if (intent.kind === "buy") return "/checkout";
    sessionStorage.setItem(FLASH, "Added to your cart.");
    return null;
  } catch (error) {
    sessionStorage.setItem(FLASH, error instanceof Error ? error.message : "That action could not be completed.");
    return null;
  }
}
