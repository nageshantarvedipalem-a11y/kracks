import { STATIC_SHELL_PARAM } from "@/lib/static-shell";
import { CategoryView } from "./category-view";

// The static build emits one shell (/c/_/); the web server serves it for every category URL.
export function generateStaticParams() {
  return [{ slug: STATIC_SHELL_PARAM }];
}

export default function CategoryPage() {
  return <CategoryView />;
}
