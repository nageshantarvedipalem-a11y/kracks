import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-2xl rounded-[28px] bg-white p-6 sm:p-8">
      <h1 className="text-3xl font-black">Terms</h1>
      <p className="mt-4 text-sm leading-6 text-[#5c5344]">
        KRACS is a marketplace. You shop from independent sellers, and each seller is responsible for the goods they list and ship. Signing in with your mobile number confirms that the number is yours. Prices, delivery charges, and rewards follow the details shown at checkout.
      </p>
    </article>
  );
}
