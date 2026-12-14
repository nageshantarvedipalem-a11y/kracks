export interface CatalogCard {
  id: string;
  title: string;
  slug: string;
  imageUrl: string | null;
  pricePaise: number;
  mrpPaise: number;
  variantId: string | null;
  sellerName: string;
  sellerSlug: string;
  categorySlug: string;
  brand?: string | null;
  rating: number | null;
  reviewCount?: number | null;
  inStock: boolean;
}

// Deal lanes are the shop's kitchen categories (slugs from apps/api/prisma/seed.ts).
export type DealLane =
  | "all"
  | "kitchen-organizers"
  | "cooking-tools"
  | "storage-solutions"
  | "cleaning-essentials"
  | "food-choppers"
  | "spice-racks"
  | "oil-dispensers"
  | "sink-accessories"
  | "home-essentials";

export const SALE_ENDS_AT = "2026-11-15T23:59:59+05:30";

export const PRICE_FILTERS = [
  { id: "all", label: "All" },
  { id: "under-499", label: "Under ₹499", min: 0, max: 49900 },
  { id: "500-1999", label: "₹500 – ₹1,999", min: 50000, max: 199900 },
  { id: "2000-4999", label: "₹2,000 – ₹4,999", min: 200000, max: 499900 },
  { id: "above-5000", label: "Above ₹5,000", min: 500000, max: Number.POSITIVE_INFINITY },
] as const;

export const DEAL_LANES: Array<{ id: DealLane; label: string }> = [
  { id: "all", label: "All Deals" },
  { id: "kitchen-organizers", label: "Kitchen Organizers" },
  { id: "cooking-tools", label: "Cooking Tools" },
  { id: "storage-solutions", label: "Storage Solutions" },
  { id: "cleaning-essentials", label: "Cleaning Essentials" },
  { id: "food-choppers", label: "Food Choppers" },
  { id: "spice-racks", label: "Spice Racks" },
  { id: "oil-dispensers", label: "Oil Dispensers" },
  { id: "sink-accessories", label: "Sink Accessories" },
  { id: "home-essentials", label: "Kitchen Essentials" },
];

export function laneFor(categorySlug: string): DealLane | "other" {
  return DEAL_LANES.some((lane) => lane.id === categorySlug && lane.id !== "all") ? (categorySlug as DealLane) : "other";
}

export function discountPercent(pricePaise: number, mrpPaise: number) {
  if (mrpPaise <= pricePaise || mrpPaise <= 0) return 0;
  return Math.round((1 - pricePaise / mrpPaise) * 100);
}

export const DEAL_SORTS = [
  { id: "featured", label: "Featured" },
  { id: "discount", label: "Highest discount" },
  { id: "price-asc", label: "Price: Low to High" },
  { id: "price-desc", label: "Price: High to Low" },
] as const;

export type DealSort = (typeof DEAL_SORTS)[number]["id"];

export function maxDiscount(products: CatalogCard[], lane?: DealLane) {
  const rows = lane ? products.filter((product) => laneFor(product.categorySlug) === lane) : products;
  return rows.reduce((max, product) => Math.max(max, discountPercent(product.pricePaise, product.mrpPaise)), 0);
}

function matchesBrand(product: CatalogCard, brand: string) {
  const needle = brand.trim().toLowerCase();
  if (!needle) return true;
  return [product.brand, product.sellerName, product.title]
    .filter((value): value is string => Boolean(value))
    .some((value) => value.toLowerCase().split(/[^a-z0-9]+/).includes(needle));
}

export function maxDiscountForQuery(products: CatalogCard[], brand: string) {
  return products.reduce((max, product) => {
    if (!matchesBrand(product, brand)) return max;
    return Math.max(max, discountPercent(product.pricePaise, product.mrpPaise));
  }, 0);
}

export function sortDeals(products: CatalogCard[], sort: DealSort) {
  const copy = [...products];
  if (sort === "price-asc") copy.sort((a, b) => a.pricePaise - b.pricePaise);
  if (sort === "price-desc") copy.sort((a, b) => b.pricePaise - a.pricePaise);
  if (sort === "discount") {
    copy.sort((a, b) => discountPercent(b.pricePaise, b.mrpPaise) - discountPercent(a.pricePaise, a.mrpPaise) || a.pricePaise - b.pricePaise);
  }
  return copy;
}

export function filterDeals(
  products: CatalogCard[],
  query: { q?: string; lane?: string; price?: string; brand?: string },
) {
  const q = query.q?.trim().toLowerCase() ?? "";
  const lane = (query.lane || "all") as DealLane;
  const price = PRICE_FILTERS.find((item) => item.id === query.price) ?? PRICE_FILTERS[0];
  const brand = query.brand?.trim().toLowerCase() ?? "";

  return products.filter((product) => {
    if (lane !== "all" && laneFor(product.categorySlug) !== lane) return false;
    if (price.id !== "all" && (product.pricePaise < price.min || product.pricePaise > price.max)) return false;
    if (brand && !matchesBrand(product, brand)) return false;
    if (q) {
      const haystack = `${product.title} ${product.sellerName} ${product.brand ?? ""} ${product.categorySlug}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}
