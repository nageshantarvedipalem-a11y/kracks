-- Data-only migration: KRACS sells kitchen products only (kitchen hacks & life hacks).
-- Cleans up the first demo catalogue on databases that already loaded it. Every statement matches the
-- original demo rows by their exact slugs, so on a fresh database (or real data) it changes nothing.

-- 1. Old demo products that already have orders: keep for order history, hide from the shop.
UPDATE `Product` p
SET p.`status` = 'ARCHIVED', p.`deletedAt` = NOW(3), p.`updatedAt` = NOW(3)
WHERE p.`slug` IN ('handloom-cotton-saree', 'block-print-cushion', 'indigo-stole', 'stoneware-bowl-set',
                   'brass-diya-pair', 'tellicherry-black-pepper', 'kashmiri-chilli', 'filter-coffee')
  AND EXISTS (SELECT 1 FROM `ProductVariant` v JOIN `OrderItem` oi ON oi.`variantId` = v.`id` WHERE v.`productId` = p.`id`);

-- 2. Old demo products without orders: delete them (images, variants and inventory cascade).
CREATE TEMPORARY TABLE `_kracs_old_demo` (`id` VARCHAR(191) COLLATE utf8mb4_unicode_ci PRIMARY KEY) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
SELECT p.`id` FROM `Product` p
WHERE p.`slug` IN ('handloom-cotton-saree', 'block-print-cushion', 'indigo-stole', 'stoneware-bowl-set',
                   'brass-diya-pair', 'tellicherry-black-pepper', 'kashmiri-chilli', 'filter-coffee')
  AND NOT EXISTS (SELECT 1 FROM `ProductVariant` v JOIN `OrderItem` oi ON oi.`variantId` = v.`id` WHERE v.`productId` = p.`id`);

DELETE ci FROM `CartItem` ci JOIN `ProductVariant` v ON v.`id` = ci.`variantId` JOIN `_kracs_old_demo` d ON d.`id` = v.`productId`;
DELETE wi FROM `WishlistItem` wi JOIN `ProductVariant` v ON v.`id` = wi.`variantId` JOIN `_kracs_old_demo` d ON d.`id` = v.`productId`;
DELETE sm FROM `StockMovement` sm JOIN `ProductVariant` v ON v.`id` = sm.`variantId` JOIN `_kracs_old_demo` d ON d.`id` = v.`productId`;
DELETE r FROM `Review` r JOIN `_kracs_old_demo` d ON d.`id` = r.`productId`;
DELETE p FROM `Product` p JOIN `_kracs_old_demo` d ON d.`id` = p.`id`;
DROP TEMPORARY TABLE `_kracs_old_demo`;

-- 3. Old demo categories: delete when empty, otherwise hide.
DELETE c FROM `Category` c
WHERE c.`slug` IN ('textiles', 'pantry', 'home')
  AND NOT EXISTS (SELECT 1 FROM `Product` p WHERE p.`categoryId` = c.`id`);
UPDATE `Category` SET `deletedAt` = NOW(3) WHERE `slug` IN ('textiles', 'pantry', 'home') AND `deletedAt` IS NULL;

-- 4. Demo sellers become kitchen marketplace sellers.
UPDATE `Seller` SET `slug` = 'clay-and-cast', `businessName` = 'Clay & Cast Kitchenware',
  `description` = 'Third-party brand: ceramic and cast iron cookware from a family workshop in Bengaluru.', `updatedAt` = NOW(3)
WHERE `slug` = 'loom-and-clay' AND NOT EXISTS (SELECT 1 FROM (SELECT `slug` FROM `Seller`) s WHERE s.`slug` = 'clay-and-cast');
UPDATE `Seller` SET `slug` = 'masala-box-co', `businessName` = 'Masala Box Co.',
  `description` = 'Manufacturer of spice racks and masala boxes.', `updatedAt` = NOW(3)
WHERE `slug` = 'spice-route' AND NOT EXISTS (SELECT 1 FROM (SELECT `slug` FROM `Seller`) s WHERE s.`slug` = 'masala-box-co');
UPDATE `Seller` SET `slug` = 'steel-nest-wholesale', `businessName` = 'Steel Nest Wholesale',
  `description` = 'Wholesale supplier of steel kitchen storage, waiting for review.', `updatedAt` = NOW(3)
WHERE `slug` = 'hill-thread' AND NOT EXISTS (SELECT 1 FROM (SELECT `slug` FROM `Seller`) s WHERE s.`slug` = 'steel-nest-wholesale');

-- 5. Same split as the seed: KRACS Kitchen (own brand) plus marketplace sellers.
UPDATE `Product` p JOIN `Seller` own ON own.`id` = p.`sellerId` AND own.`slug` = 'kracs-kitchen'
  JOIN `Seller` s ON s.`slug` = 'clay-and-cast'
SET p.`sellerId` = s.`id`
WHERE p.`slug` IN ('ceramic-canister-set', 'enamel-cast-iron-casserole');
UPDATE `Product` p JOIN `Seller` own ON own.`id` = p.`sellerId` AND own.`slug` = 'kracs-kitchen'
  JOIN `Seller` s ON s.`slug` = 'masala-box-co'
SET p.`sellerId` = s.`id`
WHERE p.`slug` IN ('rotating-spice-rack', 'steel-masala-dabba', 'wall-spice-shelf');

-- 6. Demo banners.
UPDATE `Banner` SET `title` = 'Smart Kitchen Solutions', `subtitle` = 'Organizers, tools and gadgets that make the kitchen easier.',
  `imageUrl` = 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1400&q=80', `href` = '/c/kitchen-organizers'
WHERE `href` = '/c/textiles';
UPDATE `Banner` SET `title` = 'Kitchen Hacks • Life Hacks', `subtitle` = 'Everyday essentials for the sink, the counter and the home.',
  `imageUrl` = 'https://images.unsplash.com/photo-1595515106969-1ce29566ff1c?auto=format&fit=crop&w=1400&q=80', `href` = '/c/home-essentials'
WHERE `href` = '/c/pantry';
