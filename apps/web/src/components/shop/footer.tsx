import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-[#eee] bg-white">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-3 px-4 py-8 text-sm text-[#777] sm:flex-row sm:items-center sm:justify-between">
        <Link href="/" className="text-lg font-extrabold text-[#1a1a1a]">KRACS</Link>
        <p>Multi-vendor marketplace. One checkout, and each seller ships their own share.</p>
      </div>
    </footer>
  );
}