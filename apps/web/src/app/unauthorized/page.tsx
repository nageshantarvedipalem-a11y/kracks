import Link from "next/link";

export default function UnauthorizedPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-start justify-center px-6">
      <p className="text-sm font-bold uppercase tracking-wide text-[#8a5a00]">KRACS</p>
      <h1 className="mt-2 text-3xl font-black">This area is for platform admins</h1>
      <p className="mt-3 text-sm leading-6 text-[#5c5344]">A customer or seller account cannot open the marketplace desk. Sign in with a platform admin account, or return to your own pages.</p>
      <div className="mt-6 flex gap-3">
        <Link href="/" className="rounded-full bg-[#1a1a1a] px-4 py-2 text-sm font-bold text-white">Shop</Link>
        <Link href="/seller" className="rounded-full border border-[#ead9a4] px-4 py-2 text-sm font-bold">Seller desk</Link>
      </div>
    </main>
  );
}
