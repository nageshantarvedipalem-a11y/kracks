"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Real product photography, cropped square and written into the repo by
// scripts/gen-category-photos.mjs. Serving them locally keeps the row off another site's latency
// and means a tile can never 404 because a remote photo moved.
const photo = (name: string) => `/categories/${name}.webp`;

const categories = [
  { name: "Kitchen Organizers", href: "/c/kitchen-organizers", image: photo("kitchen-organizers") },
  { name: "Cooking Tools", href: "/c/cooking-tools", image: photo("cooking-tools") },
  { name: "Storage Solutions", href: "/c/storage-solutions", image: photo("storage-solutions") },
  { name: "Cleaning Essentials", href: "/c/cleaning-essentials", image: photo("cleaning-essentials") },
  { name: "Food Choppers", href: "/c/food-choppers", image: photo("food-choppers") },
  { name: "Spice Racks", href: "/c/spice-racks", image: photo("spice-racks") },
  { name: "Oil Dispensers", href: "/c/oil-dispensers", image: photo("oil-dispensers") },
  { name: "Sink Accessories", href: "/c/sink-accessories", image: photo("sink-accessories") },
  { name: "Kitchen Essentials", href: "/c/home-essentials", image: photo("kitchen-essentials") },
  { name: "Trending Products", href: "/trending", image: photo("trending"), badge: "NEW" },
];

export function CategoryCircles({
  heading,
  // The home page needs the row to carry the page gutter; inside a page that already has one, such
  // as Offers, the caller passes "" so the padding is not applied twice.
  className = "mx-auto max-w-[1280px] px-4",
}: {
  heading?: string;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <section aria-label="Shop by category" className={className}>
      {heading ? (
        <h2 className="mb-5 flex items-center gap-2.5 text-xl font-extrabold text-[#0b1a45]">
          <span aria-hidden="true" className="h-5 w-1.5 rounded-full bg-[#f5b400]" />
          {heading}
        </h2>
      ) : null}

      <ul className="kx-stagger grid grid-cols-5 gap-x-2 gap-y-5 sm:gap-x-4 lg:grid-cols-10">
        {categories.map((category, index) => {
          const active = pathname === category.href;
          return (
            <li key={category.name}>
              <Link
                href={category.href}
                aria-current={active ? "page" : undefined}
                data-active={active ? "" : undefined}
                className="kx-cat group flex flex-col items-center gap-2.5 text-center"
              >
                <span className="kx-cat-wrap relative mx-auto block w-full max-w-[104px]">
                  <span aria-hidden="true" className="kx-cat-ring" />
                  {/* Square box sized by the column, so five across never overflow a narrow phone. */}
                  <span className="kx-cat-photo relative block aspect-square w-full overflow-hidden rounded-full border-[3px] border-white bg-[#eef0f6] shadow-[0_8px_22px_-10px_rgba(11,26,69,0.45)]">
                    <img
                      src={category.image}
                      alt=""
                      width={400}
                      height={400}
                      // The first five are on screen immediately on a phone; the rest can wait.
                      loading={index < 5 ? "eager" : "lazy"}
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                    <span aria-hidden="true" className="kx-cat-gloss" />
                  </span>
                  {category.badge ? (
                    <span className="kx-wiggle absolute -right-1 -top-1 z-10 rounded-full bg-[#e5262c] px-2 py-0.5 text-[10px] font-black text-white shadow sm:-right-2 sm:text-[11px]">
                      {category.badge}
                    </span>
                  ) : null}
                </span>
                <span className="kx-cat-label text-[12px] font-semibold leading-tight text-[#1b2238] sm:text-[14px]">
                  {category.name}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
