import Image from "next/image";
import Link from "next/link";
import { inr } from "@/lib/format";
import { WishlistButton } from "@/components/shop/wishlist-button";

export function ProductCard({
  product,
}: {
  product: {
    title: string;
    slug: string;
    imageUrl: string | null;
    pricePaise: number;
    mrpPaise: number;
    sellerName: string;
    inStock: boolean;
    variantId?: string | null;
  };
}) {
  return (
    <div className="kracs-card group relative">
      <WishlistButton variantId={product.variantId} title={product.title} className="absolute right-3 top-3 z-10" />
    <Link href={`/p/${product.slug}`} className="block">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[20px] bg-muted">
        {product.imageUrl ? (
          <Image src={product.imageUrl} alt="" fill className="object-cover transition duration-500 group-hover:scale-[1.03]" sizes="(min-width: 1024px) 25vw, 50vw" />
        ) : null}
        {!product.inStock ? <span className="absolute left-3 top-3 rounded-full bg-card px-3 py-1 text-xs">Sold out</span> : null}
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-[var(--muted-foreground)]">{product.sellerName}</p>
          <h3 className="mt-1 text-[15px] font-bold leading-snug text-[#1b2238]">{product.title}</h3>
        </div>
        <div className="text-right">
          <p className="font-medium">{inr(product.pricePaise)}</p>
          {product.mrpPaise > product.pricePaise ? <p className="text-xs text-[var(--muted-foreground)] line-through">{inr(product.mrpPaise)}</p> : null}
        </div>
      </div>
    </Link>
    </div>
  );
}
