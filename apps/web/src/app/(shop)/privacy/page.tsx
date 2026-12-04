import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-2xl rounded-[28px] bg-white p-6 sm:p-8">
      <h1 className="text-3xl font-black">Privacy Policy</h1>
      <p className="mt-4 text-sm leading-6 text-[#5c5344]">
        KRACS uses your mobile number to send a one-time sign-in code and to keep your account, orders, and addresses together. The code itself is not stored. Session cookies are HttpOnly. You can review the mobile number saved on your account after you sign in.
      </p>
    </article>
  );
}
