"use client";

export function PromotionalBanner({
  title,
  offer,
  action,
  className,
  image,
  onClick,
}: {
  title: string;
  offer: string;
  action: string;
  className: string;
  image?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex min-h-[150px] w-full overflow-hidden rounded-3xl text-left text-white shadow-md transition hover:-translate-y-0.5 hover:shadow-lg ${className}`}
    >
      <span className="z-10 p-5">
        <span className="block text-2xl font-black leading-tight">{title}</span>
        {offer ? <span className="mt-3 inline-flex rounded-full bg-white/20 px-3 py-1 text-sm font-bold">{offer}</span> : <span className="mt-3 block text-sm text-white/80">No discounted products in this category yet.</span>}
        <span className="mt-4 block text-sm font-semibold">{action}</span>
      </span>
      {image ? <img src={image} alt="" className="absolute bottom-0 right-0 h-full w-1/2 object-cover" /> : null}
    </button>
  );
}
