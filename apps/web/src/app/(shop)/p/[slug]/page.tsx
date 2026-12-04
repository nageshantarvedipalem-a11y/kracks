import { STATIC_SHELL_PARAM } from "@/lib/static-shell";
import { ProductView } from "./product-view";

// The static build emits one shell (/p/_/); the web server serves it for every product URL.
export function generateStaticParams() {
  return [{ slug: STATIC_SHELL_PARAM }];
}

export default function ProductPage() {
  return <ProductView />;
}
