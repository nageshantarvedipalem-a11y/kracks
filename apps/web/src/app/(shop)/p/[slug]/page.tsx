import type { Metadata } from "next";
import { ProductBuyer, type ProductDetail } from "@/components/shop/product-buyer";
import { serverGet } from "@/lib/api";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  try {
    const product = await serverGet<ProductDetail>(`/products/${slug}`);
    return { title: product.title, description: product.description.slice(0, 160) };
  } catch {
    return { title: "Product · KRACS" };
  }
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await serverGet<ProductDetail>(`/products/${slug}`);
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
