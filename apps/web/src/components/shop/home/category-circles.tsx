import Link from "next/link";

// Category pictures come from the client's homepage design (public/categories).
const photo = (name: string) => `/categories/${name}.jpg`;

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
  { name: "Trending Products", href: "/deals?sort=popular", image: photo("trending"), badge: "NEW" },
];

export function CategoryCircles() {
  return (
    <section aria-label="Shop by category" className="mx-auto max-w-[1280px] px-4">
      <div className="grid grid-cols-5 gap-x-2 gap-y-5 sm:gap-x-4 lg:grid-cols-10">
        {categories.map((category) => (
          <Link key={category.name} href={category.href} className="group flex flex-col items-center gap-2 text-center">
            <span className="relative">
              <span className="block h-[72px] w-[72px] overflow-hidden rounded-full bg-white shadow-[0_8px_22px_-10px_rgba(11,26,69,0.45)] ring-1 ring-[#e6e8f0] transition-transform duration-300 group-hover:-translate-y-1 group-hover:ring-2 group-hover:ring-[#f5b400] sm:h-[92px] sm:w-[92px]">
                <img src={category.image} alt="" loading="lazy" className="h-full w-full scale-[1.04] object-cover" />
              </span>
              {category.badge ? (
                <span className="absolute -right-3 -top-2 rounded-full bg-[#e5262c] px-2 py-0.5 text-[11px] font-black text-white shadow">{category.badge}</span>
              ) : null}
            </span>
            <span className="text-[12px] font-semibold leading-tight text-[#1b2238] sm:text-[14px]">{category.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
