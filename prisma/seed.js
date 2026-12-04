"use strict";

// apps/api/prisma/seed.ts
var import_client = require("@prisma/client");

// apps/api/src/common/password.ts
var import_hash_wasm = require("hash-wasm");
async function hashPassword(password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return (0, import_hash_wasm.argon2id)({
    password,
    salt,
    parallelism: 1,
    iterations: 2,
    memorySize: 19456,
    hashLength: 32,
    outputType: "encoded"
  });
}

// apps/api/prisma/seed.ts
var prisma = new import_client.PrismaClient();
var img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=80`;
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
  const roleNames = ["CUSTOMER", "SELLER", "ADMIN_STAFF", "SUPER_ADMIN"];
  for (const name of roleNames) {
    const role = await prisma.role.upsert({ where: { name }, update: {}, create: { name } });
    if (name === "SUPER_ADMIN" || name === "ADMIN_STAFF") {
      for (const permission of allPermissions) {
        if (name === "ADMIN_STAFF" && permission.key === "payouts.manage") continue;
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
          update: {},
          create: { roleId: role.id, permissionId: permission.id }
        });
      }
    }
  }
  const password = await hashPassword("Kracs@12345");
  const roles = Object.fromEntries(await prisma.role.findMany().then((rows) => rows.map((row) => [row.name, row.id])));
  async function user(input) {
    return prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash: password,
        roles: { create: [{ roleId: roles[input.role] }, ...input.extraRole ? [{ roleId: roles[input.extraRole] }] : []] }
      }
    });
  }
  const admin = await user({ name: "Ananya Rao", email: "admin@kracs.test", phone: "9000000001", role: "SUPER_ADMIN" });
  const sellerUser = await user({ name: "Mira Sen", email: "mira@kracs.test", phone: "9000000002", role: "SELLER", extraRole: "CUSTOMER" });
  const spiceUser = await user({ name: "Arun Deshpande", email: "arun@kracs.test", phone: "9000000003", role: "SELLER", extraRole: "CUSTOMER" });
  const pendingUser = await user({ name: "Leela Nair", email: "leela@kracs.test", phone: "9000000004", role: "SELLER", extraRole: "CUSTOMER" });
  const customerUser = await user({ name: "Kabir Shah", email: "kabir@kracs.test", phone: "9000000005", role: "CUSTOMER" });
  async function customerFor(userId, code) {
    return prisma.customer.create({
      data: { userId, rewards: { create: { balance: userId === customerUser.id ? 250 : 0 } }, referral: { create: { code } } }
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
      isDefault: true
    }
  });
  const loom = await prisma.seller.create({
    data: {
      userId: sellerUser.id,
      slug: "loom-and-clay",
      businessName: "Loom & Clay",
      description: "Handloom cloth and small-batch ceramics from Bengaluru.",
      status: "APPROVED",
      commissionRateBps: 800,
      gstin: "29ABCDE1234F1Z5"
    }
  });
  const spice = await prisma.seller.create({
    data: {
      userId: spiceUser.id,
      slug: "spice-route",
      businessName: "Spice Route",
      description: "Single-origin spices and coffee.",
      status: "APPROVED",
      commissionRateBps: 1200
    }
  });
  await prisma.seller.create({
    data: {
      userId: pendingUser.id,
      slug: "hill-thread",
      businessName: "Hill Thread",
      description: "Woollens from the Nilgiris, waiting for review.",
      status: "PENDING"
    }
  });
  const textiles = await prisma.category.create({
    data: { name: "Textiles", slug: "textiles", imageUrl: img("photo-1610030469983-98e550d6193c"), commissionRateBps: 1e3 }
  });
  const home = await prisma.category.create({
    data: { name: "Home", slug: "home", imageUrl: img("photo-1610701596007-11502861dcfa"), commissionRateBps: 1e3 }
  });
  const pantry = await prisma.category.create({
    data: { name: "Pantry", slug: "pantry", imageUrl: img("photo-1596040033229-a9821ebd058d"), commissionRateBps: 800 }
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
        { sku: "SAR-RED", label: "Maroon", price: 428e3, mrp: 52e4, stock: 8 },
        { sku: "SAR-IND", label: "Indigo", price: 448e3, mrp: 54e4, stock: 5 }
      ]
    },
    {
      sellerId: loom.id,
      categoryId: textiles.id,
      title: "Block-print cushion cover",
      slug: "block-print-cushion",
      description: "Square cotton cushion cover printed with hand-cut wooden blocks. Hidden zipper, washable in cold water.",
      image: img("photo-1584100936595-c0654b55a2e2"),
      variants: [
        { sku: "CUSH-SAND", label: "Sand", price: 89e3, mrp: 11e4, stock: 20 },
        { sku: "CUSH-FOREST", label: "Forest", price: 89e3, mrp: 11e4, stock: 14 }
      ]
    },
    {
      sellerId: loom.id,
      categoryId: textiles.id,
      title: "Indigo stole",
      slug: "indigo-stole",
      description: "A light wool-cotton stole dyed in natural indigo. Soft enough for daily wear, with a raw fringe.",
      image: img("photo-1601924994987-69e26d50dc26"),
      variants: [{ sku: "STOLE-IND", label: "One size", price: 165e3, mrp: 19e4, stock: 11 }]
    },
    {
      sellerId: loom.id,
      categoryId: home.id,
      title: "Stoneware bowl set",
      slug: "stoneware-bowl-set",
      description: "A set of four speckled stoneware bowls. Fired to be food safe, microwave safe and uneven in the way handmade things are.",
      image: img("photo-1610701596007-11502861dcfa"),
      variants: [{ sku: "BOWL-4", label: "Set of 4", price: 246e3, mrp: 28e4, stock: 9 }]
    },
    {
      sellerId: loom.id,
      categoryId: home.id,
      title: "Brass diya pair",
      slug: "brass-diya-pair",
      description: "Two polished brass diyas with a low, steady cup. They darken beautifully with use.",
      image: img("photo-1606293926075-69a00dbfde81"),
      variants: [{ sku: "DIYA-2", label: "Pair", price: 76e3, mrp: 98e3, stock: 16 }]
    },
    {
      sellerId: spice.id,
      categoryId: pantry.id,
      title: "Tellicherry black pepper",
      slug: "tellicherry-black-pepper",
      description: "Bold Malabar peppercorns, packed the week they were graded. Use whole and crush as you cook.",
      image: img("photo-1596040033229-a9821ebd058d"),
      variants: [
        { sku: "PEP-100", label: "100 g", price: 24e3, mrp: 28e3, stock: 40 },
        { sku: "PEP-200", label: "200 g", price: 42e3, mrp: 5e4, stock: 25 }
      ]
    },
    {
      sellerId: spice.id,
      categoryId: pantry.id,
      title: "Kashmiri chilli",
      slug: "kashmiri-chilli",
      description: "Mild chilli chosen for colour. It turns a gravy deep red without making it harsh.",
      image: img("photo-1583119022894-919a68a3d0e3"),
      variants: [{ sku: "CHILLI-100", label: "100 g", price: 18e3, mrp: 22e3, stock: 30 }]
    },
    {
      sellerId: spice.id,
      categoryId: pantry.id,
      title: "Filter coffee",
      slug: "filter-coffee",
      description: "An 80:20 peaberry and chicory blend roasted for a South Indian filter. Chocolate, jaggery and a clean finish.",
      image: img("photo-1447933601403-0c6688de566e"),
      variants: [
        { sku: "COF-250", label: "250 g", price: 32e3, mrp: 38e3, stock: 22 },
        { sku: "COF-500", label: "500 g", price: 58e3, mrp: 68e3, stock: 12 }
      ]
    }
  ];
  for (const item of catalogue) {
    const product = await prisma.product.create({
      data: {
        sellerId: item.sellerId,
        categoryId: item.categoryId,
        title: item.title,
        slug: item.slug,
        description: item.description,
        status: "ACTIVE",
        images: { create: { url: item.image, alt: item.title } },
        variants: {
          create: item.variants.map((variant) => ({
            sku: variant.sku,
            label: variant.label,
            pricePaise: variant.price,
            mrpPaise: variant.mrp,
            inventory: { create: { onHand: variant.stock, lowStockThreshold: 3 } }
          }))
        }
      },
      include: { variants: true }
    });
    await prisma.stockMovement.createMany({
      data: product.variants.map((variant) => ({
        variantId: variant.id,
        type: "INITIAL",
        onHandDelta: item.variants.find((entry) => entry.sku === variant.sku)?.stock ?? 0,
        reason: "Opening stock"
      }))
    });
  }
  await prisma.banner.createMany({
    data: [
      {
        title: "Many makers. One checkout.",
        subtitle: "Cloth, clay and spice from independent sellers, paid once.",
        imageUrl: img("photo-1610030469983-98e550d6193c"),
        href: "/c/textiles",
        sort: 0
      },
      {
        title: "The pantry is open",
        subtitle: "Pepper, chilli and filter coffee, packed this week.",
        imageUrl: img("photo-1596040033229-a9821ebd058d"),
        href: "/c/pantry",
        sort: 1
      }
    ]
  });
  const now = /* @__PURE__ */ new Date();
  await prisma.coupon.create({
    data: {
      code: "WELCOME10",
      type: "PERCENT",
      value: 10,
      minOrderPaise: 49900,
      maxDiscountPaise: 2e4,
      perUserLimit: 1,
      startsAt: now,
      endsAt: new Date(now.getFullYear() + 1, now.getMonth(), now.getDate())
    }
  });
  await prisma.deliveryRule.createMany({
    data: [
      { pincode: "*", serviceable: true, chargePaise: 4900, freeAbovePaise: 49900, codAllowed: true },
      { pincode: "999999", serviceable: false, chargePaise: 0, freeAbovePaise: 0, codAllowed: false }
    ]
  });
  const settings = {
    defaultCommissionBps: 1e3,
    gstBps: 500,
    returnWindowDays: 7,
    pointValuePaise: 10,
    pointsPerHundredRupees: 1,
    rewardCapBps: 2e3,
    reservationMinutes: 15,
    referralPoints: 100
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.appSetting.create({ data: { key, value } });
  }
  await prisma.auditLog.create({
    data: { actorId: admin.id, action: "seed", entity: "platform", entityId: "kracs", after: { demo: true } }
  });
  console.log("Seeded KRACS demo data.");
  console.log("Admin  admin@kracs.test  / Kracs@12345");
  console.log("Seller mira@kracs.test   / Kracs@12345");
  console.log("Seller arun@kracs.test   / Kracs@12345");
  console.log("Pending leela@kracs.test / Kracs@12345");
  console.log("Customer kabir@kracs.test / Kracs@12345");
}
main().catch((error) => {
  console.error(error);
  process.exit(1);
}).finally(async () => {
  await prisma.$disconnect();
});
