import Link from "next/link";

// Category artwork is vector (public/categories/*.svg, drawn by scripts/gen-category-art.mjs), so the
// circles stay sharp on high-density screens.
const photo = (name: string) => `/categories/${name}.svg`;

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

export function CategoryCircles() {
  return (
    <section aria-label="Shop by category" className="mx-auto max-w-[1280px] px-4">
      <div className="kx-stagger grid grid-cols-5 gap-x-2 gap-y-5 sm:gap-x-4 lg:grid-cols-10">
        {categories.map((category) => (
          <Link key={category.name} href={category.href} className="kx-cat group flex flex-col items-center gap-2.5 text-center">
            <span className="kx-cat-wrap relative grid place-items-center">
              <span aria-hidden="true" className="kx-cat-ring" />
              <span className="kx-cat-photo relative block h-[72px] w-[72px] overflow-hidden rounded-full border-[3px] border-white bg-white shadow-[0_8px_22px_-10px_rgba(11,26,69,0.45)] sm:h-[92px] sm:w-[92px]">
                <img src={category.image} alt="" loading="lazy" className="h-full w-full scale-[1.04] object-cover" />
              </span>
              {category.badge ? (
                <span className="kx-wiggle absolute -right-3 -top-2 z-10 rounded-full bg-[#e5262c] px-2 py-0.5 text-[11px] font-black text-white shadow">{category.badge}</span>
              ) : null}
            </span>
            <span className="kx-cat-label text-[12px] font-semibold leading-tight text-[#1b2238] sm:text-[14px]">{category.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
