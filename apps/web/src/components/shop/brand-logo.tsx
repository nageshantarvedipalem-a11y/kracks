import Link from "next/link";

/**
 * KRACS mascot logo (client artwork: the girl in the gold KRACS cart, transparent background, in public/brand)
 * with the tagline under it. The cart already spells KRACS, so there is no separate wordmark.
 */
export function BrandLogo({ className = "", size = 76, tagline = true }: { className?: string; size?: number; tagline?: boolean }) {
  // Artwork is 329x200 (aspect 1.645).
  const width = Math.round(size * 1.645);
  return (
    <Link href="/" aria-label="KRACS home" className={`flex flex-col items-center ${className}`}>
      <img
        src="/brand/kracs-mascot-header.png"
        alt=""
        width={width}
        height={size}
        className="drop-shadow-[0_0_10px_rgba(255,190,40,0.35)]"
        style={{ width, height: size }}
      />
      {tagline ? (
        <span className="mt-0.5 hidden items-center gap-1.5 whitespace-nowrap text-[11px] font-semibold text-white/90 sm:flex">
          <span className="h-px w-3 bg-[#ffc928]" />
          Kitchen Hacks <span className="text-[#ffc928]">•</span> Life Hacks
          <span className="h-px w-3 bg-[#ffc928]" />
        </span>
      ) : null}
    </Link>
  );
}
