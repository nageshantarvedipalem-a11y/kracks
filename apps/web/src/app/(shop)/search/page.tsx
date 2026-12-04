import { ProductCard } from "@/components/shop/product-card";
import { serverGet } from "@/lib/api";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const data = await serverGet<{ items: Array<Parameters<typeof ProductCard>[0]["product"] & { id: string }> }>(`/search?q=${encodeURIComponent(q)}`);
  return (
    <div>
      <h1 className="font-display text-5xl">Search</h1>
      <p className="mt-2 text-[var(--muted-foreground)]">{q ? `Results for “${q}”` : "Type in the search box to look across sellers."}</p>
      {data.items.length === 0 ? <p className="mt-8">No matches. Try a shorter word, or browse a category.</p> : null}
      <div className="mt-8 grid grid-cols-2 gap-5 lg:grid-cols-3">
        {data.items.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </div>
  );
}
