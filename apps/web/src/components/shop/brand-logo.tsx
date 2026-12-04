import Link from "next/link";

/** KRACS logo (client artwork in public/brand) with the wordmark and tagline. */
export function BrandLogo({ className = "", size = 52, tagline = true }: { className?: string; size?: number; tagline?: boolean }) {
  return (
    <Link href="/" aria-label="KRACS home" className={`flex items-center gap-2.5 ${className}`}>
      <img
        src="/brand/kracs-logo-192.png"
        alt=""
        width={size}
        height={size}
        className="rounded-[14px] shadow-[0_0_18px_rgba(255,190,40,0.35)]"
        style={{ width: size, height: size }}
      />
      <span className="hidden leading-none sm:block">
        <span className="block bg-gradient-to-b from-[#ffe27a] via-[#ffc928] to-[#d98e00] bg-clip-text text-[26px] font-black tracking-wide text-transparent [text-shadow:0_1px_0_rgba(0,0,0,0.15)]">
          KRACS
        </span>
        {tagline ? (
          <span className="mt-1 block whitespace-nowrap text-[11px] font-semibold text-white/85">Kitchen Hacks • Life Hacks</span>
        ) : null}
      </span>
    </Link>
  );
}
