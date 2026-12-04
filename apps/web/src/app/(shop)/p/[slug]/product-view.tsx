"use client";

import { useEffect, useState } from "react";
import { ProductBuyer, type ProductDetail } from "@/components/shop/product-buyer";
import { api } from "@/lib/api";
import { useRouteParam } from "@/lib/route-param";

export function ProductView() {
  const slug = useRouteParam("slug", 1);
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!slug) return;
    setProduct(null);
    setError("");
    api<ProductDetail>(`/products/${encodeURIComponent(slug)}`)
      .then((data) => {
        setProduct(data);
        document.title = `${data.title} · KRACS`;
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "We could not find that product."));
  }, [slug]);

  if (error) return <p className="mx-auto max-w-[1180px] p-6">{error}</p>;
  if (!product) return <p className="mx-auto max-w-[1180px] p-6 text-sm text-[#777]">Loading product…</p>;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description,
    image: product.images.map((image) => image.url),
    ...(product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
    offers: {
      "@type": "Offer",
      priceCurrency: "INR",
      price: (product.variants[0]?.pricePaise ?? 0) / 100,
      availability: product.variants.some((variant) => variant.available > 0) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };
  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ProductBuyer product={product} />
    </div>
  );
}
