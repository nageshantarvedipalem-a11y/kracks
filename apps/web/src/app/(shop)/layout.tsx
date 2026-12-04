import { Suspense } from "react";
import { LoginPrompt } from "@/components/auth/login-prompt";
import { Footer } from "@/components/shop/footer";
import { Header } from "@/components/shop/header";
import { ShopFrame } from "@/components/shop/shop-frame";

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="market min-h-screen bg-[#f6f7fb] text-[#1c1c1c]">
      <Header />
      <main>
        <ShopFrame>{children}</ShopFrame>
      </main>
      <Footer />
      <Suspense>
        <LoginPrompt />
      </Suspense>
    </div>
  );
}
