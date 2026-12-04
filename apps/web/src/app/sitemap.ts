import type { MetadataRoute } from "next";
import { serverGet } from "@/lib/api";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await serverGet<{ items: Array<{ slug: string }> }>("/products?take=50").catch(() => ({ items: [] }));
  return [
    { url: "http://localhost:3000/" },
    ...products.items.map((product) => ({ url: `http://localhost:3000/p/${product.slug}` })),
  ];
}
