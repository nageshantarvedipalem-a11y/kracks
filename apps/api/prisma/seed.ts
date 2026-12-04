import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/common/password";

const prisma = new PrismaClient();

const img = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=80`;

async function main() {
  const already = await prisma.user.findUnique({ where: { email: "admin@kracs.test" } });
  if (already) {
    console.log("Seed already applied.");
    return;
  }

  const permissions = ["orders.refund", "payouts.manage", "catalog.moderate", "sellers.review"];
  for (const key of permissions) {
    await prisma.permission.upsert({ where: { key }, update: {}, create: { key } });
  }
  const allPermissions = await prisma.permission.findMany();
  const roleNames = ["CUSTOMER", "SELLER", "ADMIN_STAFF", "SUPER_ADMIN"] as const;
  for (const name of roleNames) {
    const role = await prisma.role.upsert({ where: { name }, update: {}, create: { name } });
    if (name === "SUPER_ADMIN" || name === "ADMIN_STAFF") {
      for (const permission of allPermissions) {
        if (name === "ADMIN_STAFF" && permission.key === "payouts.manage") continue;
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
          update: {},
          create: { roleId: role.id, permissionId: permission.id },
        });
      }
    }
  }

  const password = await hashPassword("Kracs@12345");
  const roles = Object.fromEntries(await prisma.role.findMany().then((rows) => rows.map((row) => [row.name, row.id])));

  async function user(input: { name: string; email: string; phone: string; role: string; extraRole?: string }) {
    return prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash: password,
        roles: { create: [{ roleId: roles[input.role] }, ...(input.extraRole ? [{ roleId: roles[input.extraRole] }] : [])] },
      },
    });
  }

  const admin = await user({ name: "Ananya Rao", email: "admin@kracs.test", phone: "9000000001", role: "SUPER_ADMIN" });
  const sellerUser = await user({ name: "Mira Sen", email: "mira@kracs.test", phone: "9000000002", role: "SELLER", extraRole: "CUSTOMER" });
  const spiceUser = await user({ name: "Arun Deshpande", email: "arun@kracs.test", phone: "9000000003", role: "SELLER", extraRole: "CUSTOMER" });
  const pendingUser = await user({ name: "Leela Nair", email: "leela@kracs.test", phone: "9000000004", role: "SELLER", extraRole: "CUSTOMER" });
  const customerUser = await user({ name: "Kabir Shah", email: "kabir@kracs.test", phone: "9000000005", role: "CUSTOMER" });

  async function customerFor(userId: string, code: string) {
    return prisma.customer.create({
      data: { userId, rewards: { create: { balance: userId === customerUser.id ? 250 : 0 } }, referral: { create: { code } } },
    });
  }
  await customerFor(sellerUser.id, "MIRA10");
  await customerFor(spiceUser.id, "ARUN10");
  await customerFor(pendingUser.id, "LEELA10");
  const customer = await customerFor(customerUser.id, "KABIR10");
  await prisma.address.create({
    data: {
      customerId: customer.id,
      label: "Home",
      line1: "18 Residency Road",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560001",
      phone: "9000000005",
      isDefault: true,
    },
  });

  const loom = await prisma.seller.create({
    data: {
      userId: sellerUser.id,
      slug: "loom-and-clay",
      businessName: "Loom & Clay",
      description: "Handloom cloth and small-batch ceramics from Bengaluru.",
      status: "APPROVED",
      commissionRateBps: 800,
      gstin: "29ABCDE1234F1Z5",
    },
  });
  const spice = await prisma.seller.create({
    data: {
      userId: spiceUser.id,
      slug: "spice-route",
      businessName: "Spice Route",
      description: "Single-origin spices and coffee.",
      status: "APPROVED",
      commissionRateBps: 1200,
    },
  });
  await prisma.seller.create({
    data: {
      userId: pendingUser.id,
      slug: "hill-thread",
      businessName: "Hill Thread",
      description: "Woollens from the Nilgiris, waiting for review.",
      status: "PENDING",
    },
  });

  const textiles = await prisma.category.create({
    data: { name: "Textiles", slug: "textiles", imageUrl: img("photo-1610030469983-98e550d6193c"), commissionRateBps: 1000 },
  });
  const home = await prisma.category.create({
    data: { name: "Home", slug: "home", imageUrl: img("photo-1610701596007-11502861dcfa"), commissionRateBps: 1000 },
  });
  const pantry = await prisma.category.create({
    data: { name: "Pantry", slug: "pantry", imageUrl: img("photo-1596040033229-a9821ebd058d"), commissionRateBps: 800 },
  });

  const catalogue = [
    {
      sellerId: loom.id,
      categoryId: textiles.id,
      title: "Handloom cotton saree",
      slug: "handloom-cotton-saree",
      description: "A breathable cotton saree woven on a pit loom, with a narrow zari border. Each piece is finished by the same family workshop.",
      image: img("photo-1610030469983-98e550d6193c"),
      variants: [
        { sku: "SAR-RED", label: "Maroon", price: 428000, mrp: 520000, stock: 8 },
        { sku: "SAR-IND", label: "Indigo", price: 448000, mrp: 540000, stock: 5 },
      ],
    },
    {
      sellerId: loom.id,
      categoryId: textiles.id,
      title: "Block-print cushion cover",
      slug: "block-print-cushion",
      description: "Square cotton cushion cover printed with hand-cut wooden blocks. Hidden zipper, washable in cold water.",
      image: img("photo-1584100936595-c0654b55a2e2"),
      variants: [
        { sku: "CUSH-SAND", label: "Sand", price: 89000, mrp: 110000, stock: 20 },
        { sku: "CUSH-FOREST", label: "Forest", price: 89000, mrp: 110000, stock: 14 },
      ],
    },
    {
      sellerId: loom.id,
      categoryId: textiles.id,
      title: "Indigo stole",
      slug: "indigo-stole",
      description: "A light wool-cotton stole dyed in natural indigo. Soft enough for daily wear, with a raw fringe.",
      image: img("photo-1601924994987-69e26d50dc26"),
      variants: [{ sku: "STOLE-IND", label: "One size", price: 165000, mrp: 190000, stock: 11 }],
    },
    {
      sellerId: loom.id,
      categoryId: home.id,
      title: "Stoneware bowl set",
      slug: "stoneware-bowl-set",
      description: "A set of four speckled stoneware bowls. Fired to be food safe, microwave safe and uneven in the way handmade things are.",
      image: img("photo-1610701596007-11502861dcfa"),
      variants: [{ sku: "BOWL-4", label: "Set of 4", price: 246000, mrp: 280000, stock: 9 }],
    },
    {
      sellerId: loom.id,
      categoryId: home.id,
      title: "Brass diya pair",
      slug: "brass-diya-pair",
      description: "Two polished brass diyas with a low, steady cup. They darken beautifully with use.",
      image: img("photo-1606293926075-69a00dbfde81"),
      variants: [{ sku: "DIYA-2", label: "Pair", price: 76000, mrp: 98000, stock: 16 }],
    },
    {
      sellerId: spice.id,
      categoryId: pantry.id,
      title: "Tellicherry black pepper",
      slug: "tellicherry-black-pepper",
      description: "Bold Malabar peppercorns, packed the week they were graded. Use whole and crush as you cook.",
      image: img("photo-1596040033229-a9821ebd058d"),
      variants: [
        { sku: "PEP-100", label: "100 g", price: 24000, mrp: 28000, stock: 40 },
        { sku: "PEP-200", label: "200 g", price: 42000, mrp: 50000, stock: 25 },
      ],
    },
    {
      sellerId: spice.id,
      categoryId: pantry.id,
      title: "Kashmiri chilli",
      slug: "kashmiri-chilli",
      description: "Mild chilli chosen for colour. It turns a gravy deep red without making it harsh.",
      image: img("photo-1583119022894-919a68a3d0e3"),
      variants: [{ sku: "CHILLI-100", label: "100 g", price: 18000, mrp: 22000, stock: 30 }],
    },
    {
      sellerId: spice.id,
      categoryId: pantry.id,
      title: "Filter coffee",
      slug: "filter-coffee",
      description: "An 80:20 peaberry and chicory blend roasted for a South Indian filter. Chocolate, jaggery and a clean finish.",
      image: img("photo-1447933601403-0c6688de566e"),
      variants: [
        { sku: "COF-250", label: "250 g", price: 32000, mrp: 38000, stock: 22 },
        { sku: "COF-500", label: "500 g", price: 58000, mrp: 68000, stock: 12 },
      ],
    },
  ];

  // Kitchen Hacks • Life Hacks catalogue (client design): one demo seller, nine categories, three products each.
  const kitchenUser = await user({ name: "Ravi Kumar", email: "ravi@kracs.test", phone: "9000000006", role: "SELLER", extraRole: "CUSTOMER" });
  await customerFor(kitchenUser.id, "RAVI10");
  const kitchen = await prisma.seller.create({
    data: {
      userId: kitchenUser.id,
      slug: "kracs-kitchen",
      businessName: "KRACS Kitchen",
      description: "Kitchen hacks and life hacks: organizers, tools and everyday essentials.",
      status: "APPROVED",
      commissionRateBps: 1000,
    },
  });
  const kitchenCategories = [
    { name: "Kitchen Organizers", slug: "kitchen-organizers", image: "photo-1556910096-6f5e72db6803" },
    { name: "Cooking Tools", slug: "cooking-tools", image: "photo-1590794056226-79ef3a8147e1" },
    { name: "Storage Solutions", slug: "storage-solutions", image: "photo-1595246140625-573b715d11dc" },
    { name: "Cleaning Essentials", slug: "cleaning-essentials", image: "photo-1563453392212-326f5e854473" },
    { name: "Food Choppers", slug: "food-choppers", image: "photo-1620706857370-e1b9770e8bb1" },
    { name: "Spice Racks", slug: "spice-racks", image: "photo-1596040033229-a9821ebd058d" },
    { name: "Oil Dispensers", slug: "oil-dispensers", image: "photo-1528740561666-dc2479dc08ab" },
    { name: "Sink Accessories", slug: "sink-accessories", image: "photo-1595515106969-1ce29566ff1c" },
    { name: "Home Essentials", slug: "home-essentials", image: "photo-1612196808214-b8e1d6145a8c" },
  ];
  const cat: Record<string, string> = {};
  // Demo sales counts so "Trending" mixes categories: each category's first product sells most.
  const seen: Record<string, number> = {};
  const popularity = (category: string) => {
    const rank = (seen[category] = (seen[category] ?? -1) + 1);
    return 300 - rank * 100 - Object.keys(cat).indexOf(category) * 4;
  };
  for (const entry of kitchenCategories) {
    const row = await prisma.category.create({
      data: { name: entry.name, slug: entry.slug, imageUrl: img(entry.image), commissionRateBps: 1000 },
    });
    cat[entry.slug] = row.id;
  }
  const k = (
    category: string,
    title: string,
    slug: string,
    image: string,
    description: string,
    variants: Array<[sku: string, label: string, price: number, mrp: number, stock: number]>,
  ) => ({
    sellerId: kitchen.id,
    salesCount: popularity(category),
    categoryId: cat[category],
    title,
    slug,
    description,
    image: img(image),
    variants: variants.map(([sku, label, price, mrp, stock]) => ({ sku, label, price, mrp, stock })),
  });
  catalogue.push(
    k("kitchen-organizers", "Bamboo drawer organizer", "bamboo-drawer-organizer", "photo-1556910096-6f5e72db6803",
      "Expandable bamboo tray with seven compartments for cutlery and tools. Fits most kitchen drawers.",
      [["ORG-BAMBOO", "Expandable", 89900, 129900, 25]]),
    k("kitchen-organizers", "3-tier counter shelf", "three-tier-counter-shelf", "photo-1556909172-54557c7e4fb7",
      "Rust-proof metal shelf that turns one corner of the counter into three. Holds jars, mugs and small appliances.",
      [["ORG-SHELF-BLK", "Black", 149900, 219900, 18], ["ORG-SHELF-WHT", "White", 149900, 219900, 12]]),
    k("kitchen-organizers", "Ceramic canister set", "ceramic-canister-set", "photo-1610701596007-11502861dcfa",
      "Three stoneware canisters with bamboo lids for tea, sugar and coffee. Airtight silicone seals.",
      [["ORG-CAN-3", "Set of 3", 119900, 159900, 20]]),
    k("cooking-tools", "Chef knife set with roll", "chef-knife-set", "photo-1593618998160-e34014e67546",
      "Six stainless steel knives with wooden handles and a canvas roll to store them. Hand-sharpened edges.",
      [["COOK-KNIFE-6", "6 pieces", 249900, 349900, 14]]),
    k("cooking-tools", "Enamel cast iron casserole", "enamel-cast-iron-casserole", "photo-1590794056226-79ef3a8147e1",
      "Heavy cast iron pot with a glossy enamel finish. Slow-cooks dal and biryani evenly, oven safe.",
      [["COOK-CAST-3L", "3 litre", 389900, 499900, 9], ["COOK-CAST-5L", "5 litre", 469900, 599900, 6]]),
    k("cooking-tools", "Non-stick cookware trio", "non-stick-cookware-trio", "photo-1556910633-5099dc3971e8",
      "Tawa, frying pan and kadai with a PFOA-free coating. Works on gas and induction.",
      [["COOK-TRIO", "3 pieces", 279900, 399900, 16]]),
    k("storage-solutions", "Stackable storage boxes", "stackable-storage-boxes", "photo-1595246140625-573b715d11dc",
      "Foldable kraft boxes with lids for shelves and wardrobes. Stack three high without sagging.",
      [["STOR-BOX-4", "Set of 4", 69900, 99900, 30]]),
    k("storage-solutions", "Insulated steel bottle", "insulated-steel-bottle", "photo-1589365278144-c9e705f843ba",
      "Double-wall vacuum bottle that keeps water cold for 24 hours and chai hot for 12.",
      [["STOR-BTL-750", "750 ml", 79900, 109900, 40], ["STOR-BTL-1L", "1 litre", 94900, 129900, 25]]),
    k("storage-solutions", "Airtight container set", "airtight-container-set", "photo-1556911220-bff31c812dba",
      "Six clear BPA-free containers with locking lids for pulses, rice and snacks. See what is running low.",
      [["STOR-AIR-6", "Set of 6", 129900, 179900, 22]]),
    k("cleaning-essentials", "Spray bottle cleaning kit", "spray-bottle-cleaning-kit", "photo-1563453392212-326f5e854473",
      "Two trigger spray bottles, microfibre cloths and reusable gloves for kitchen counters and glass.",
      [["CLEAN-KIT", "Kit", 59900, 89900, 35]]),
    k("cleaning-essentials", "Eco cleaner refill pack", "eco-cleaner-refill-pack", "photo-1583947215259-38e31be8751f",
      "Plant-based surface, glass and dish cleaners in refill bottles. No harsh fumes.",
      [["CLEAN-ECO-3", "3 x 500 ml", 74900, 99900, 28]]),
    k("cleaning-essentials", "Handmade dishwash soap bars", "handmade-dishwash-soap", "photo-1600857544200-b2f666a9a2ec",
      "Coconut oil soap bars that cut grease without drying hands. Comes with a draining soap dish.",
      [["CLEAN-SOAP-4", "Pack of 4", 39900, 59900, 50]]),
    k("food-choppers", "Pull-cord vegetable chopper", "pull-cord-vegetable-chopper", "photo-1620706857370-e1b9770e8bb1",
      "Chops onions, tomatoes and herbs in seconds with three sharp blades. No electricity needed.",
      [["CHOP-PULL-500", "500 ml", 34900, 59900, 45], ["CHOP-PULL-900", "900 ml", 44900, 74900, 30]]),
    k("food-choppers", "Salad spinner and chopper", "salad-spinner-chopper", "photo-1594834749740-74b3f6764be4",
      "Wash, spin dry and chop greens in one bowl. Blades lift out for cleaning.",
      [["CHOP-SALAD", "2-in-1", 89900, 129900, 20]]),
    k("food-choppers", "Multi-blade vegetable dicer", "multi-blade-vegetable-dicer", "photo-1584269600464-37b1b58a9fe7",
      "Dices, slices and grates with five interchangeable blades and a catch tray.",
      [["CHOP-DICER", "5 blades", 74900, 119900, 24]]),
    k("spice-racks", "Rotating spice rack", "rotating-spice-rack", "photo-1596040033229-a9821ebd058d",
      "360 degree carousel with 16 glass jars and labels. Spin to the masala you need.",
      [["SPICE-ROT-16", "16 jars", 129900, 189900, 15]]),
    k("spice-racks", "Steel masala dabba", "steel-masala-dabba", "photo-1606787366850-de6330128bfc",
      "Classic seven-bowl stainless steel spice box with a tight lid and a small spoon.",
      [["SPICE-DABBA", "7 bowls", 64900, 89900, 26]]),
    k("spice-racks", "Wall spice shelf", "wall-spice-shelf", "photo-1583119022894-919a68a3d0e3",
      "Two-tier wooden wall shelf for spice jars. Frees up counter space next to the stove.",
      [["SPICE-WALL", "2 tier", 79900, 109900, 18]]),
    k("oil-dispensers", "Glass oil sprayer pair", "glass-oil-sprayer-pair", "photo-1528740561666-dc2479dc08ab",
      "Amber glass bottles with a fine mist sprayer. Use less oil for tadka, air fryer and salads.",
      [["OIL-SPRAY-2", "Pair", 49900, 79900, 40]]),
    k("oil-dispensers", "Stainless oil dispenser", "stainless-oil-dispenser", "photo-1617093727343-374698b1b08d",
      "Drip-free steel oil can with a fine spout and a mesh filter for re-used oil.",
      [["OIL-STEEL-1L", "1 litre", 54900, 79900, 30]]),
    k("oil-dispensers", "Olive oil cruet", "olive-oil-cruet", "photo-1556911073-52527ac43761",
      "Clear glass cruet with a pouring cap, easy to refill. Shows exactly how much is left.",
      [["OIL-CRUET", "500 ml", 39900, 59900, 32]]),
    k("sink-accessories", "Sink caddy with drain", "sink-caddy-with-drain", "photo-1595515106969-1ce29566ff1c",
      "Holds sponge, scrubber and dish soap with a tray that drains straight into the sink.",
      [["SINK-CADDY", "One size", 44900, 69900, 35]]),
    k("sink-accessories", "Over-the-sink dish rack", "over-the-sink-dish-rack", "photo-1581622558663-b2e33377dfb2",
      "Adjustable steel rack that sits over the sink so dishes drip dry without taking counter space.",
      [["SINK-RACK", "Adjustable", 189900, 259900, 12]]),
    k("sink-accessories", "Faucet splash guard set", "faucet-splash-guard-set", "photo-1584622650111-993a426fbf0a",
      "Silicone splash guard and faucet extender to keep counters dry. Fits most taps.",
      [["SINK-GUARD", "Set", 29900, 49900, 40]]),
    k("home-essentials", "Ceramic table vase", "ceramic-table-vase", "photo-1612196808214-b8e1d6145a8c",
      "Matte white ceramic vase for fresh or dried flowers. Calm on any table.",
      [["HOME-VASE", "Medium", 69900, 99900, 20]]),
    k("home-essentials", "Silent wall clock", "silent-wall-clock", "photo-1563861826100-9cb868fdbe1c",
      "Minimal 12 inch clock with a sweep movement that never ticks.",
      [["HOME-CLOCK", "12 inch", 79900, 119900, 18]]),
    k("home-essentials", "Laundry storage shelf", "laundry-storage-shelf", "photo-1626806787461-102c1bfaaea1",
      "Slim bamboo shelf for detergents, baskets and towels next to the washing machine.",
      [["HOME-LAUNDRY", "3 tier", 159900, 229900, 10]]),
  );

  for (const item of catalogue) {
    const product = await prisma.product.create({
      data: {
        sellerId: item.sellerId,
        categoryId: item.categoryId,
        title: item.title,
        slug: item.slug,
        description: item.description,
        status: "ACTIVE",
        salesCount: "salesCount" in item ? item.salesCount : 0,
        images: { create: { url: item.image, alt: item.title } },
        variants: {
          create: item.variants.map((variant) => ({
            sku: variant.sku,
            label: variant.label,
            pricePaise: variant.price,
            mrpPaise: variant.mrp,
            inventory: { create: { onHand: variant.stock, lowStockThreshold: 3 } },
          })),
        },
      },
      include: { variants: true },
    });
    await prisma.stockMovement.createMany({
      data: product.variants.map((variant) => ({
        variantId: variant.id,
        type: "INITIAL" as const,
        onHandDelta: item.variants.find((entry) => entry.sku === variant.sku)?.stock ?? 0,
        reason: "Opening stock",
      })),
    });
  }

  await prisma.banner.createMany({
    data: [
      {
        title: "Many makers. One checkout.",
        subtitle: "Cloth, clay and spice from independent sellers, paid once.",
        imageUrl: img("photo-1610030469983-98e550d6193c"),
        href: "/c/textiles",
        sort: 0,
      },
      {
        title: "The pantry is open",
        subtitle: "Pepper, chilli and filter coffee, packed this week.",
        imageUrl: img("photo-1596040033229-a9821ebd058d"),
        href: "/c/pantry",
        sort: 1,
      },
    ],
  });

  const now = new Date();
  await prisma.coupon.create({
    data: {
      code: "WELCOME10",
      type: "PERCENT",
      value: 10,
      minOrderPaise: 49900,
      maxDiscountPaise: 20000,
      perUserLimit: 1,
      startsAt: now,
      endsAt: new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()),
    },
  });

  await prisma.deliveryRule.createMany({
    data: [
      { pincode: "*", serviceable: true, chargePaise: 4900, freeAbovePaise: 49900, codAllowed: true },
      { pincode: "999999", serviceable: false, chargePaise: 0, freeAbovePaise: 0, codAllowed: false },
    ],
  });

  const settings: Record<string, number> = {
    defaultCommissionBps: 1000,
    gstBps: 500,
    returnWindowDays: 7,
    pointValuePaise: 10,
    pointsPerHundredRupees: 1,
    rewardCapBps: 2000,
    reservationMinutes: 15,
    referralPoints: 100,
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.appSetting.create({ data: { key, value } });
  }

  await prisma.auditLog.create({
    data: { actorId: admin.id, action: "seed", entity: "platform", entityId: "kracs", after: { demo: true } },
  });
  console.log("Seeded KRACS demo data.");
  console.log("Admin  admin@kracs.test  / Kracs@12345");
  console.log("Seller mira@kracs.test   / Kracs@12345");
  console.log("Seller arun@kracs.test   / Kracs@12345");
  console.log("Pending leela@kracs.test / Kracs@12345");
  console.log("Customer kabir@kracs.test / Kracs@12345");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
