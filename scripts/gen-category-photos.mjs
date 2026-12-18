// Builds the round category tiles in apps/web/public/categories from real product photography.
//
// The photo ids are the ones apps/api/prisma/seed.ts already gives each Category, so a tile shows
// the same picture as the category it links to. They are fetched once and written into the repo
// rather than hot-linked: the home page must not wait on another site, and a remote URL that goes
// away would leave a broken tile.
//
// Needs sharp, which is not a dependency of this repo (nothing in the build or CI runs this file):
//   npm i -g sharp
// With sharp installed elsewhere, point SHARP_PATH at it (NODE_PATH does not work for ESM):
//   SHARP_PATH=/path/to/node_modules/sharp node scripts/gen-category-photos.mjs
// Run: node scripts/gen-category-photos.mjs

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "apps/web/public/categories");

// slug -> Unsplash photo id. Each one was checked by eye: the picture has to show the thing the
// category sells, close up and well lit, and still read at 72px on a phone. Where seed.ts's own
// Category.imageUrl showed something else (its "oil dispensers" photo is a pair of cleaning
// sprays, its "sink accessories" photo is a bathroom vanity), a matching photo is used instead.
const photos = {
  "kitchen-organizers": "photo-1786413847287-b746f56cd1af", // drawer dividers holding trays and boards
  "cooking-tools": "photo-1593618998160-e34014e67546", // chef knife set laid out on white
  "storage-solutions": "photo-1621318551436-68573392fd5c", // glass storage jars of pulses
  "cleaning-essentials": "photo-1563453392212-326f5e854473", // spray bottle and glove on mint
  "food-choppers": "photo-1620706857370-e1b9770e8bb1", // chopped vegetables in mid-air on yellow
  "spice-racks": "photo-1596040033229-a9821ebd058d", // ground spices arranged on white boards
  "oil-dispensers": "photo-1552592074-ea7a91b851b3", // amber oil bottle with a chrome pour spout
  "sink-accessories": "photo-1780930425732-6fe2d9de072f", // plates draining in a steel sink rack
  "kitchen-essentials": "photo-1633536705119-bcc37bf6c84e", // utensils hanging from a wall rail
  "trending": "photo-1590794056226-79ef3a8147e1", // orange cast-iron casserole, the shop's hero look
};

// 400px covers the largest tile (112px) on a 3x screen; the tiles are square, so one size serves all.
const SIZE = 400;

async function loadSharp() {
  for (const spec of [process.env.SHARP_PATH, "sharp"]) {
    if (!spec) continue;
    const ref = /[\\/]/.test(spec) ? pathToFileURL(spec).href : spec;
    try {
      const mod = await import(ref);
      return mod.default ?? mod;
    } catch {
      // try the next candidate
    }
  }
  return null;
}

const sharp = await loadSharp();
if (!sharp) {
  console.error("sharp is not installed. See the note at the top of this file.");
  process.exit(1);
}

await mkdir(outDir, { recursive: true });

for (const [slug, id] of Object.entries(photos)) {
  const url = `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=90`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${slug}: ${res.status} ${res.statusText}`);
  const input = Buffer.from(await res.arrayBuffer());

  const out = await sharp(input)
    // A centre crop, because every photo above was picked with its subject in the middle: it is
    // predictable, where sharp's "attention" strategy sometimes wandered off the product.
    .resize(SIZE, SIZE, { fit: "cover", position: "centre" })
    // A small, uniform lift so ten photos from ten shoots sit together as one row.
    .modulate({ saturation: 1.07 })
    .sharpen({ sigma: 0.8 })
    .webp({ quality: 82, effort: 6 })
    .toBuffer();

  await writeFile(join(outDir, `${slug}.webp`), out);
  console.log(`${slug}.webp  ${(out.length / 1024).toFixed(1)} kB`);
}

console.log(`\nWrote ${Object.keys(photos).length} tiles to apps/web/public/categories`);
