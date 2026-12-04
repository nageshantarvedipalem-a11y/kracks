import Link from "next/link";

const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=240&h=240&q=70`;

const categories = [
  { name: "Kitchen Organizers", href: "/c/kitchen-organizers", image: photo("photo-1610701596007-11502861dcfa") },
  { name: "Cooking Tools", href: "/c/cooking-tools", image: photo("photo-1590794056226-79ef3a8147e1") },
  { name: "Storage Solutions", href: "/c/storage-solutions", image: photo("photo-1595246140625-573b715d11dc") },
  { name: "Cleaning Essentials", href: "/c/cleaning-essentials", image: photo("photo-1563453392212-326f5e854473") },
  { name: "Food Choppers", href: "/c/food-choppers", image: photo("photo-1584269600464-37b1b58a9fe7") },
  { name: "Spice Racks", href: "/c/spice-racks", image: photo("photo-1596040033229-a9821ebd058d") },
  { name: "Oil Dispensers", href: "/c/oil-dispensers", image: photo("photo-1528740561666-dc2479dc08ab") },
  { name: "Sink Accessories", href: "/c/sink-accessories", image: photo("photo-1584622650111-993a426fbf0a") },
  { name: "Home Essentials", href: "/c/home-essentials", image: photo("photo-1622372738946-62e02505feb3") },
  { name: "Trending Products", href: "/deals?sort=popular", image: photo("photo-1606787366850-de6330128bfc"), badge: "NEW" },
];

export function CategoryCircles() {
  return (
    <section aria-label="Shop by category" className="mx-auto max-w-[1280px] px-4">
      <div className="grid grid-cols-5 gap-x-2 gap-y-5 sm:gap-x-4 lg:grid-cols-10">
        {categories.map((category) => (
          <Link key={category.name} href={category.href} className="group flex flex-col items-center gap-2 text-center">
            <span className="relative">
              <span className="block h-[72px] w-[72px] overflow-hidden rounded-full bg-white shadow-[0_8px_22px_-10px_rgba(11,26,69,0.45)] ring-1 ring-[#e6e8f0] transition-transform duration-300 group-hover:-translate-y-1 group-hover:ring-2 group-hover:ring-[#f5b400] sm:h-[92px] sm:w-[92px]">
                <img src={category.image} alt="" loading="lazy" className="h-full w-full object-cover" />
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
