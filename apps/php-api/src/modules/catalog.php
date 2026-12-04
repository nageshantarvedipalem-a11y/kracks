<?php
// Port of apps/api/src/modules/catalog (Meilisearch is not used on shared hosting; search falls back to SQL LIKE,
// which the Node API also does when MEILI_HOST is unset).

declare(strict_types=1);

const PRODUCT_CARD_SQL = 'SELECT p.id, p.title, p.slug, p.createdAt, p.salesCount,
        s.businessName AS sellerName, s.slug AS sellerSlug, c.slug AS categorySlug, b.name AS brand,
        (SELECT pi.url FROM `ProductImage` pi WHERE pi.productId = p.id ORDER BY pi.sort ASC LIMIT 1) AS imageUrl,
        v.id AS variantId, v.pricePaise, v.mrpPaise, inv.onHand, inv.reserved
    FROM `Product` p
    JOIN `Seller` s ON s.id = p.sellerId
    JOIN `Category` c ON c.id = p.categoryId
    LEFT JOIN `Brand` b ON b.id = p.brandId
    LEFT JOIN `ProductVariant` v ON v.id = (
        SELECT v2.id FROM `ProductVariant` v2 WHERE v2.productId = p.id ORDER BY v2.pricePaise ASC, v2.id ASC LIMIT 1
    )
    LEFT JOIN `Inventory` inv ON inv.variantId = v.id';

function to_card(array $row): array
{
    $available = (int) ($row['onHand'] ?? 0) - (int) ($row['reserved'] ?? 0);
    return [
        'id' => $row['id'],
        'title' => $row['title'],
        'slug' => $row['slug'],
        'imageUrl' => $row['imageUrl'],
        'pricePaise' => (int) ($row['pricePaise'] ?? 0),
        'mrpPaise' => (int) ($row['mrpPaise'] ?? 0),
        'variantId' => $row['variantId'],
        'sellerName' => $row['sellerName'],
        'sellerSlug' => $row['sellerSlug'],
        'categorySlug' => $row['categorySlug'],
        'brand' => $row['brand'],
        'rating' => null,
        'inStock' => $available > 0,
    ];
}

function list_products(array $q): array
{
    $page = max(1, (int) ($q['page'] ?? 1));
    $take = max(1, min(100, (int) ($q['take'] ?? 12)));
    $where = ["p.deletedAt IS NULL", "p.status = 'ACTIVE'", "s.status = 'APPROVED'"];
    $params = [];
    if (!empty($q['category'])) {
        $where[] = 'c.slug = ?';
        $params[] = $q['category'];
    }
    if (isset($q['q']) && $q['q'] !== '') {
        $like = '%' . addcslashes((string) $q['q'], '%_\\') . '%';
        $where[] = '(p.title LIKE ? OR p.description LIKE ? OR b.name LIKE ?)';
        array_push($params, $like, $like, $like);
    }
    $min = isset($q['min']) && $q['min'] !== '' ? (int) $q['min'] : null;
    $max = isset($q['max']) && $q['max'] !== '' ? (int) $q['max'] : null;
    if ($min || $max) {
        $cond = ['vx.productId = p.id'];
        if ($min) { $cond[] = 'vx.pricePaise >= ?'; $params[] = $min; }
        if ($max) { $cond[] = 'vx.pricePaise <= ?'; $params[] = $max; }
        $where[] = 'EXISTS (SELECT 1 FROM `ProductVariant` vx WHERE ' . implode(' AND ', $cond) . ')';
    }
    $whereSql = implode(' AND ', $where);
    $order = ($q['sort'] ?? '') === 'popular' ? 'p.salesCount DESC' : 'p.createdAt DESC';
    $offset = ($page - 1) * $take;
    $rows = Db::all(PRODUCT_CARD_SQL . " WHERE $whereSql ORDER BY $order LIMIT $take OFFSET $offset", $params);
    $total = (int) Db::value(
        "SELECT COUNT(*) FROM `Product` p JOIN `Seller` s ON s.id = p.sellerId JOIN `Category` c ON c.id = p.categoryId
         LEFT JOIN `Brand` b ON b.id = p.brandId WHERE $whereSql",
        $params,
    );
    return ['items' => array_map('to_card', $rows), 'total' => $total, 'page' => $page, 'pages' => max(1, (int) ceil($total / $take))];
}

function register_catalog_routes(Router $r): void
{
    $r->get('/home', function () {
        return [
            'banners' => Db::findAll('Banner', ['active' => true], '`sort` ASC'),
            'categories' => Db::findAll('Category', ['deletedAt' => null, 'parentId' => null], 'name ASC'),
            'fresh' => list_products(['sort' => 'new', 'take' => 8])['items'],
            'popular' => list_products(['sort' => 'popular', 'take' => 8])['items'],
        ];
    }, true);

    $r->get('/categories', function () {
        $all = Db::findAll('Category', ['deletedAt' => null], 'name ASC');
        return array_map(function ($category) use ($all) {
            $category['children'] = array_values(array_filter($all, fn ($c) => $c['parentId'] === $category['id']));
            return $category;
        }, $all);
    }, true);

    $r->get('/products', fn (Request $req) => list_products(array_diff_key($req->query, ['take' => 1])), true);

    $r->get('/search', fn (Request $req) => list_products([
        'q' => $req->query['q'] ?? '',
        'category' => $req->query['category'] ?? null,
        'sort' => $req->query['sort'] ?? null,
        'page' => $req->query['page'] ?? 1,
    ]), true);

    $r->get('/search/suggest', function (Request $req) {
        $q = (string) ($req->query['q'] ?? '');
        $like = '%' . addcslashes($q, '%_\\') . '%';
        $rows = Db::all(
            PRODUCT_CARD_SQL . " WHERE p.status = 'ACTIVE' AND p.deletedAt IS NULL AND s.status = 'APPROVED' AND p.title LIKE ? LIMIT 6",
            [$like],
        );
        return array_map('to_card', $rows);
    }, true);

    $r->get('/delivery', function (Request $req) {
        $pincode = (string) ($req->query['pincode'] ?? '');
        if (!preg_match('/^\d{6}$/', $pincode)) fail(400, 'Enter a 6 digit Indian pincode.');
        $rule = Db::find('DeliveryRule', ['pincode' => $pincode]) ?? Db::find('DeliveryRule', ['pincode' => '*']);
        if (!$rule || !$rule['serviceable']) {
            return ['pincode' => $pincode, 'serviceable' => false, 'chargePaise' => null, 'freeAbovePaise' => null, 'codAllowed' => false, 'message' => 'We do not deliver to this pincode yet.'];
        }
        return [
            'pincode' => $pincode,
            'serviceable' => true,
            'chargePaise' => $rule['chargePaise'],
            'freeAbovePaise' => $rule['freeAbovePaise'],
            'codAllowed' => $rule['codAllowed'],
            'message' => 'Delivery is available to this pincode. No delivery time is published for this route.',
        ];
    }, true);

    $r->get('/products/{slug}', function (Request $req) {
        $product = Db::one(
            "SELECT p.*, c.name AS categoryName, c.slug AS categorySlug, b.name AS brandName, s.businessName, s.slug AS sellerSlug
             FROM `Product` p JOIN `Seller` s ON s.id = p.sellerId JOIN `Category` c ON c.id = p.categoryId
             LEFT JOIN `Brand` b ON b.id = p.brandId
             WHERE p.slug = ? AND p.deletedAt IS NULL AND p.status = 'ACTIVE' AND s.status = 'APPROVED' LIMIT 1",
            [$req->params['slug']],
        );
        if (!$product) fail(404, 'We could not find that product.');
        $variants = Db::all(
            'SELECT v.*, inv.onHand, inv.reserved FROM `ProductVariant` v LEFT JOIN `Inventory` inv ON inv.variantId = v.id
             WHERE v.productId = ? ORDER BY v.pricePaise ASC, v.id ASC',
            [$product['id']],
        );
        $summary = Db::one('SELECT AVG(rating) AS avg, COUNT(*) AS n FROM `Review` WHERE productId = ?', [$product['id']]);
        $similar = Db::all(
            PRODUCT_CARD_SQL . " WHERE p.categoryId = ? AND p.id <> ? AND p.status = 'ACTIVE' AND p.deletedAt IS NULL AND s.status = 'APPROVED' LIMIT 4",
            [$product['categoryId'], $product['id']],
        );
        $reviews = Db::all(
            'SELECT r.id, r.rating, r.body, r.createdAt, u.name AS author FROM `Review` r
             JOIN `Customer` cu ON cu.id = r.customerId JOIN `User` u ON u.id = cu.userId
             WHERE r.productId = ? ORDER BY r.createdAt DESC LIMIT 8',
            [$product['id']],
        );
        return [
            'id' => $product['id'],
            'title' => $product['title'],
            'slug' => $product['slug'],
            'description' => $product['description'],
            'category' => ['name' => $product['categoryName'], 'slug' => $product['categorySlug']],
            'brand' => $product['brandName'],
            'seller' => ['name' => $product['businessName'], 'slug' => $product['sellerSlug']],
            'images' => Db::findAll('ProductImage', ['productId' => $product['id']], '`sort` ASC'),
            'rating' => $summary['avg'] !== null ? (float) $summary['avg'] : null,
            'reviewCount' => (int) $summary['n'],
            'variants' => array_map(fn ($v) => [
                'id' => $v['id'],
                'sku' => $v['sku'],
                'label' => $v['label'],
                'pricePaise' => (int) $v['pricePaise'],
                'mrpPaise' => (int) $v['mrpPaise'],
                'available' => (int) ($v['onHand'] ?? 0) - (int) ($v['reserved'] ?? 0),
            ], $variants),
            'reviews' => array_map(fn ($rv) => [
                'id' => $rv['id'],
                'rating' => (int) $rv['rating'],
                'body' => $rv['body'],
                'author' => $rv['author'],
                'createdAt' => iso($rv['createdAt']),
            ], $reviews),
            'similar' => array_map('to_card', $similar),
        ];
    }, true);
}
