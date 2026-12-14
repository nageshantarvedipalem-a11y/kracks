-- Data-only migration: the shop sells kitchen products only.
-- "Home Essentials" (vase, wall clock, laundry shelf) becomes "Kitchen Essentials" with three kitchen products.
-- Rows are changed in place (same ids, variants and stock), matched by the original demo slugs and SKUs,
-- so on a fresh database or real data this changes nothing.

-- 1. Category.
UPDATE `Category`
SET `name` = 'Kitchen Essentials',
    `imageUrl` = 'https://images.unsplash.com/photo-1633536705119-bcc37bf6c84e?auto=format&fit=crop&w=1400&q=80',
    `updatedAt` = NOW(3)
WHERE `slug` = 'home-essentials' AND `name` = 'Home Essentials';

-- 2. Products (only when the new slug is still free).
UPDATE `Product`
SET `title` = 'Cotton kitchen towel set', `slug` = 'cotton-kitchen-towel-set',
    `description` = 'Four absorbent cotton kitchen towels with hanging loops. Dry dishes, hands and counters without leaving lint.',
    `updatedAt` = NOW(3)
WHERE `slug` = 'ceramic-table-vase'
  AND NOT EXISTS (SELECT 1 FROM (SELECT `slug` FROM `Product`) p WHERE p.`slug` = 'cotton-kitchen-towel-set');

UPDATE `Product`
SET `title` = 'Silicone utensil set with holder', `slug` = 'silicone-utensil-set',
    `description` = 'Six heat-safe silicone spatulas, ladles and tongs in a countertop holder. Gentle on non-stick pans.',
    `updatedAt` = NOW(3)
WHERE `slug` = 'silent-wall-clock'
  AND NOT EXISTS (SELECT 1 FROM (SELECT `slug` FROM `Product`) p WHERE p.`slug` = 'silicone-utensil-set');

UPDATE `Product`
SET `title` = 'Wall utensil hanging rail', `slug` = 'wall-utensil-rail',
    `description` = 'Stainless steel rail with eight sliding S-hooks. Keeps ladles, whisks and strainers within reach of the stove.',
    `updatedAt` = NOW(3)
WHERE `slug` = 'laundry-storage-shelf'
  AND NOT EXISTS (SELECT 1 FROM (SELECT `slug` FROM `Product`) p WHERE p.`slug` = 'wall-utensil-rail');

-- 3. Product photos.
UPDATE `ProductImage` i JOIN `Product` p ON p.`id` = i.`productId`
SET i.`url` = 'https://images.unsplash.com/photo-1766727923634-39d57e8d7538?auto=format&fit=crop&w=1400&q=80', i.`alt` = 'Cotton kitchen towel set'
WHERE p.`slug` = 'cotton-kitchen-towel-set' AND i.`url` LIKE '%photo-1612196808214-b8e1d6145a8c%';

UPDATE `ProductImage` i JOIN `Product` p ON p.`id` = i.`productId`
SET i.`url` = 'https://images.unsplash.com/photo-1587742378970-0c834078a7ce?auto=format&fit=crop&w=1400&q=80', i.`alt` = 'Silicone utensil set with holder'
WHERE p.`slug` = 'silicone-utensil-set' AND i.`url` LIKE '%photo-1563861826100-9cb868fdbe1c%';

UPDATE `ProductImage` i JOIN `Product` p ON p.`id` = i.`productId`
SET i.`url` = 'https://images.unsplash.com/photo-1633536705119-bcc37bf6c84e?auto=format&fit=crop&w=1400&q=80', i.`alt` = 'Wall utensil hanging rail'
WHERE p.`slug` = 'wall-utensil-rail' AND i.`url` LIKE '%photo-1626806787461-102c1bfaaea1%';

-- 4. Variants: new SKUs, labels and prices (stock stays as it is).
UPDATE `ProductVariant` SET `sku` = 'KIT-TOWEL-4', `label` = 'Pack of 4', `pricePaise` = 49900, `mrpPaise` = 79900, `updatedAt` = NOW(3)
WHERE `sku` = 'HOME-VASE' AND NOT EXISTS (SELECT 1 FROM (SELECT `sku` FROM `ProductVariant`) v WHERE v.`sku` = 'KIT-TOWEL-4');
UPDATE `ProductVariant` SET `sku` = 'KIT-UTENSIL-6', `label` = '6 tools + holder', `pricePaise` = 89900, `mrpPaise` = 139900, `updatedAt` = NOW(3)
WHERE `sku` = 'HOME-CLOCK' AND NOT EXISTS (SELECT 1 FROM (SELECT `sku` FROM `ProductVariant`) v WHERE v.`sku` = 'KIT-UTENSIL-6');
UPDATE `ProductVariant` SET `sku` = 'KIT-RAIL-60', `label` = '60 cm, 8 hooks', `pricePaise` = 64900, `mrpPaise` = 99900, `updatedAt` = NOW(3)
WHERE `sku` = 'HOME-LAUNDRY' AND NOT EXISTS (SELECT 1 FROM (SELECT `sku` FROM `ProductVariant`) v WHERE v.`sku` = 'KIT-RAIL-60');

-- 5. Demo banner wording.
UPDATE `Banner` SET `subtitle` = 'Everyday kitchen essentials for the sink, the counter and the stove.'
WHERE `href` = '/c/home-essentials' AND `subtitle` = 'Everyday essentials for the sink, the counter and the home.';
