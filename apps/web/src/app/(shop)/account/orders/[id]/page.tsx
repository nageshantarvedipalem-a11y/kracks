import { STATIC_SHELL_PARAM } from "@/lib/static-shell";
import { OrderView } from "./order-view";

// The static build emits one shell (/account/orders/_/); the web server serves it for every order URL.
export function generateStaticParams() {
  return [{ id: STATIC_SHELL_PARAM }];
}

export default function OrderDetailPage() {
  return <OrderView />;
}
