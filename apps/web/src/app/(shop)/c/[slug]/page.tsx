import { ProductCard } from "@/components/shop/product-card";
import { serverGet } from "@/lib/api";

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await serverGet<{ items: Array<Parameters<typeof ProductCard>[0]["product"] & { id: string }> }>(`/products?category=${slug}`);
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-accent">Category</p>
      <h1 className="mt-2 font-display text-5xl capitalize">{slug.replaceAll("-", " ")}</h1>
      {data.items.length === 0 ? <p className="mt-8 text-[var(--muted-foreground)]">No products in this aisle yet.</p> : null}
      <div className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-3">
        {data.items.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </div>
  );
}
