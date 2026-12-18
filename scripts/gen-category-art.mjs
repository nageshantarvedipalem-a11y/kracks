// Draws the shop's category artwork as SVG (apps/web/public/categories/*.svg).
// Vector, so the circles stay sharp on every screen; the old 96x96 JPEGs were blurry at 92px on 2x displays.
// Run: node scripts/gen-category-art.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "apps", "web", "public", "categories");

// Brand palette (same values as the header and hero).
const NAVY = "#0b1a45";
const STEEL = "#2d4583";
const GOLD = "#f5b400";
const GOLD_LIGHT = "#ffd23f";
const WHITE = "#ffffff";

/** Each tile: a soft two-tone disc, a light sweep for depth, then the drawing. */
function tile({ id, from, to, art }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="${id}">
  <defs>
    <linearGradient id="bg-${id}" x1="0" y1="0" x2="0.65" y2="1">
      <stop offset="0" stop-color="${from}"/>
      <stop offset="1" stop-color="${to}"/>
    </linearGradient>
    <linearGradient id="gold-${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${GOLD_LIGHT}"/>
      <stop offset="1" stop-color="${GOLD}"/>
    </linearGradient>
    <clipPath id="disc-${id}"><circle cx="256" cy="256" r="256"/></clipPath>
  </defs>
  <g clip-path="url(#disc-${id})">
    <rect width="512" height="512" fill="url(#bg-${id})"/>
    <ellipse cx="150" cy="86" rx="230" ry="150" fill="${WHITE}" opacity="0.38"/>
    <path d="M0 400c120 44 250 52 512 8v104H0z" fill="${NAVY}" opacity="0.06"/>
  </g>
  <g stroke-linecap="round" stroke-linejoin="round">
${art.trim().split("\n").map((line) => `    ${line.trim()}`).join("\n")}
  </g>
</svg>
`;
}

const S = `stroke="${NAVY}" fill="none" stroke-width="16"`;
const SF = `stroke="${NAVY}" stroke-width="16"`;
// Thicker variant: never append a second stroke-width to S, duplicate attributes make the SVG invalid.
const S_BOLD = `stroke="${NAVY}" fill="none" stroke-width="24"`;

const tiles = [
  {
    id: "kitchen-organizers",
    from: "#fff3d2",
    to: "#ffe2a3",
    // A two-shelf rack holding jars.
    art: `
      <rect x="96" y="132" width="320" height="252" rx="20" ${S}/>
      <line x1="96" y1="258" x2="416" y2="258" ${S}/>
      <rect x="130" y="166" width="68" height="76" rx="12" fill="url(#gold-kitchen-organizers)" ${SF}/>
      <rect x="222" y="178" width="68" height="64" rx="12" fill="${WHITE}" ${SF}/>
      <rect x="314" y="160" width="68" height="82" rx="12" fill="${STEEL}" ${SF}/>
      <rect x="130" y="292" width="110" height="58" rx="12" fill="${WHITE}" ${SF}/>
      <rect x="264" y="292" width="118" height="58" rx="12" fill="url(#gold-kitchen-organizers)" ${SF}/>
      <line x1="140" y1="384" x2="140" y2="420" ${S}/>
      <line x1="372" y1="384" x2="372" y2="420" ${S}/>
    `,
  },
  {
    id: "cooking-tools",
    from: "#ffe9cf",
    to: "#ffd0a0",
    // A crock with a spatula, spoon and whisk.
    art: `
      <path d="M168 296h176l-18 136a24 24 0 0 1-24 20h-92a24 24 0 0 1-24-20z" fill="url(#gold-cooking-tools)" ${SF}/>
      <rect x="152" y="268" width="208" height="38" rx="18" fill="${WHITE}" ${SF}/>
      <path d="M212 268V140a26 26 0 0 1 52 0v26" ${S}/>
      <path d="M212 166h52" ${S}/>
      <path d="M300 268V112" ${S}/>
      <path d="M300 112c-30 0-46 22-46 46s16 44 46 44 46-20 46-44-16-46-46-46z" fill="${STEEL}" ${SF} transform="translate(0,-4) scale(1)"/>
      <path d="M176 268V96" ${S}/>
      <path d="M176 96c-22 10-34 34-34 58s12 42 34 50" ${S}/>
      <path d="M176 96c22 10 34 34 34 58s-12 42-34 50" ${S}/>
    `,
  },
  {
    id: "storage-solutions",
    from: "#e4f0ff",
    to: "#c2dbff",
    // Three stacked, sealed containers.
    art: `
      <rect x="112" y="316" width="288" height="106" rx="18" fill="${WHITE}" ${SF}/>
      <rect x="100" y="286" width="312" height="40" rx="18" fill="url(#gold-storage-solutions)" ${SF}/>
      <rect x="144" y="196" width="224" height="92" rx="16" fill="${WHITE}" ${SF}/>
      <rect x="132" y="170" width="248" height="34" rx="16" fill="${STEEL}" ${SF}/>
      <rect x="186" y="98" width="140" height="74" rx="14" fill="${WHITE}" ${SF}/>
      <rect x="174" y="76" width="164" height="30" rx="14" fill="url(#gold-storage-solutions)" ${SF}/>
      <line x1="166" y1="348" x2="166" y2="392" ${S}/>
      <line x1="346" y1="348" x2="346" y2="392" ${S}/>
    `,
  },
  {
    id: "cleaning-essentials",
    from: "#dff6ef",
    to: "#b2e6d6",
    // A spray bottle beside a scrub brush.
    art: `
      <path d="M156 206h92a22 22 0 0 1 22 22v178a22 22 0 0 1-22 22h-92a22 22 0 0 1-22-22V228a22 22 0 0 1 22-22z" fill="${WHITE}" ${SF}/>
      <rect x="134" y="262" width="136" height="66" rx="10" fill="url(#gold-cleaning-essentials)" ${SF}/>
      <path d="M178 206v-40h48v40" ${S}/>
      <path d="M226 142h66l24 34" ${S}/>
      <path d="M226 128h34" ${S}/>
      <circle cx="350" cy="150" r="9" fill="${STEEL}" stroke="none"/>
      <circle cx="386" cy="186" r="9" fill="${STEEL}" stroke="none"/>
      <circle cx="356" cy="214" r="9" fill="${STEEL}" stroke="none"/>
      <rect x="298" y="316" width="118" height="46" rx="16" fill="url(#gold-cleaning-essentials)" ${SF}/>
      <path d="M312 362v34M342 362v34M372 362v34M402 362v34" ${S}/>
    `,
  },
  {
    id: "food-choppers",
    from: "#e8f7d8",
    to: "#c7ebaa",
    // The chopper: clear bowl, blade, green pull knob.
    art: `
      <path d="M136 238h240l-20 160a26 26 0 0 1-26 22H182a26 26 0 0 1-26-22z" fill="${WHITE}" ${SF}/>
      <path d="M176 300h160" ${S}/>
      <circle cx="212" cy="352" r="16" fill="${GOLD}" stroke="none"/>
      <circle cx="262" cy="372" r="14" fill="#e5262c" stroke="none"/>
      <circle cx="310" cy="348" r="15" fill="#2f9e44" stroke="none"/>
      <rect x="120" y="198" width="272" height="44" rx="20" fill="${STEEL}" ${SF}/>
      <rect x="226" y="124" width="60" height="78" rx="20" fill="url(#gold-food-choppers)" ${SF}/>
      <path d="M186 118h140" ${S}/>
      <path d="M196 268l60 36 60-36" ${S}/>
    `,
  },
  {
    id: "spice-racks",
    from: "#ffe6e0",
    to: "#ffc5b6",
    // A tiered rack of spice jars.
    art: `
      <path d="M92 404h328" ${S}/>
      <path d="M118 404V268h276v136" ${S}/>
      <path d="M118 302h276" ${S}/>
      <rect x="146" y="196" width="60" height="72" rx="12" fill="url(#gold-spice-racks)" ${SF}/>
      <rect x="226" y="176" width="60" height="92" rx="12" fill="${WHITE}" ${SF}/>
      <rect x="306" y="206" width="60" height="62" rx="12" fill="#c0491f" ${SF}/>
      <path d="M152 196v-20h48v20M232 176v-22h48v22M312 206v-20h48v20" ${S}/>
      <rect x="152" y="330" width="72" height="54" rx="12" fill="${WHITE}" ${SF}/>
      <rect x="288" y="330" width="72" height="54" rx="12" fill="url(#gold-spice-racks)" ${SF}/>
    `,
  },
  {
    id: "oil-dispensers",
    from: "#fff7cf",
    to: "#ffe793",
    // A glass oil bottle with a pouring spout.
    art: `
      <path d="M212 170h88v58l44 72a56 56 0 0 1 9 31v83a28 28 0 0 1-28 28H187a28 28 0 0 1-28-28v-83a56 56 0 0 1 9-31l44-72z" fill="${WHITE}" ${SF}/>
      <path d="M163 318h186v94a28 28 0 0 1-28 28H191a28 28 0 0 1-28-28z" fill="url(#gold-oil-dispensers)" stroke="none"/>
      <path d="M163 318h186" ${S}/>
      <rect x="206" y="124" width="100" height="48" rx="16" fill="${STEEL}" ${SF}/>
      <path d="M306 148h42a26 26 0 0 1 26 26v26" ${S}/>
      <path d="M374 212c-9 12-14 22-14 30a14 14 0 0 0 28 0c0-8-5-18-14-30z" fill="${GOLD}" stroke="none"/>
      <path d="M212 170h88" ${S}/>
    `,
  },
  {
    id: "sink-accessories",
    from: "#e2f3fb",
    to: "#b5e0f2",
    // A sink basin with a mixer tap.
    art: `
      <path d="M104 262h304v50a98 98 0 0 1-98 98H202a98 98 0 0 1-98-98z" fill="${WHITE}" ${SF}/>
      <path d="M84 234h344a14 14 0 0 1 0 28H84a14 14 0 0 1 0-28z" fill="url(#gold-sink-accessories)" ${SF}/>
      <circle cx="256" cy="336" r="34" fill="none" ${SF}/>
      <circle cx="256" cy="336" r="12" fill="${STEEL}" stroke="none"/>
      <path d="M312 234v-66a54 54 0 0 0-108 0v22" ${S}/>
      <circle cx="204" cy="212" r="20" fill="${STEEL}" ${SF}/>
    `,
  },
  {
    id: "kitchen-essentials",
    from: "#ffeedd",
    to: "#ffd4b0",
    // A lidded pot beside a frying pan.
    art: `
      <path d="M110 240h212v116a52 52 0 0 1-52 52H162a52 52 0 0 1-52-52z" fill="${WHITE}" ${SF}/>
      <path d="M92 212h248a14 14 0 0 1 0 28H92a14 14 0 0 1 0-28z" fill="url(#gold-kitchen-essentials)" ${SF}/>
      <path d="M216 212v-26" ${S}/>
      <circle cx="216" cy="172" r="16" fill="${STEEL}" ${SF}/>
      <path d="M322 268h22M88 268H66" ${S}/>
      <path d="M268 330a62 62 0 1 0 124 0z" fill="${STEEL}" ${SF} opacity="0"/>
      <path d="M282 322h128a0 0 0 0 1 0 0 64 64 0 0 1-64 64h0a64 64 0 0 1-64-64z" fill="${STEEL}" ${SF}/>
      <path d="M410 322h44" ${S}/>
    `,
  },
  {
    id: "trending",
    from: "#ffe3e3",
    to: "#ffb9b9",
    // A rising chart arrow over a flame: what is selling fastest.
    art: `
      <path d="M104 372l84-92 62 52 66-98 76 56" ${S_BOLD}/>
      <path d="M318 290l74-6 6 74" ${S_BOLD}/>
      <path d="M256 118c36 34 54 62 54 84a54 54 0 0 1-108 0c0-22 18-50 54-84z" fill="url(#gold-trending)" ${SF}/>
      <path d="M256 170c14 16 22 28 22 38a22 22 0 0 1-44 0c0-10 8-22 22-38z" fill="#e5262c" stroke="none"/>
      <path d="M96 420h320" ${S}/>
    `,
  },
];

mkdirSync(out, { recursive: true });
for (const item of tiles) {
  writeFileSync(path.join(out, `${item.id}.svg`), tile(item));
}
console.log(`Wrote ${tiles.length} category tiles to apps/web/public/categories/`);
