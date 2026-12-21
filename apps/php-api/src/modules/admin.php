<?php
// Port of apps/api/src/modules/admin (admin.controller.ts + admin.service.ts) for hosting that
// runs PHP instead of Node: same routes, same JSON. Without it every page of the admin desk got
// the 501 from pending.php.
//
// Not ported: POST /admin/orders/{id}/transition. It runs the order state machine together with
// refund, restock, seller-earning and ledger settlement, which is money handling worth porting on
// its own rather than in passing; pending.php still answers 501 for that one path.

declare(strict_types=1);

/** apps/api/src/domain/state-machine.ts */
const SELLER_TRANSITIONS = [
    'PENDING_PAYMENT' => [],
    'PLACED' => ['ACCEPTED', 'REJECTED_BY_SELLER'],
    'ACCEPTED' => ['PACKED', 'CANCELLED'],
    'PACKED' => ['SHIPPED', 'CANCELLED'],
    'SHIPPED' => ['OUT_FOR_DELIVERY'],
    'OUT_FOR_DELIVERY' => ['DELIVERED'],
    'DELIVERED' => ['RETURN_REQUESTED'],
    'RETURN_REQUESTED' => ['RETURN_APPROVED', 'DELIVERED'],
    'RETURN_APPROVED' => ['RETURNED'],
    'RETURNED' => ['REFUNDED'],
    'REJECTED_BY_SELLER' => [],
    'CANCELLED' => [],
    'REFUNDED' => [],
];

/** Orders that count as money taken, matching the service's `paid` filter. */
const ADMIN_PAID_STATUSES = "o.status NOT IN ('CANCELLED', 'EXPIRED', 'PENDING_PAYMENT')";

function admin_user(Request $req): array
{
    return Auth::requireRole($req->user, 'ADMIN_STAFF');
}

function admin_require_permission(array $user, string $key): void
{
    if (in_array('SUPER_ADMIN', $user['roles'], true)) return;
    if (!in_array($key, $user['permissions'], true)) fail(403, 'You do not have access to this.');
}

function admin_audit(string $actorId, string $action, string $entity, string $entityId, ?array $after = null, ?array $before = null): void
{
    Db::insert('AuditLog', [
        'actorId' => $actorId,
        'action' => $action,
        'entity' => $entity,
        'entityId' => $entityId,
        'before' => $before,
        'after' => $after,
    ]);
}

function admin_setting_put(string $key, mixed $value): void
{
    if (Db::find('AppSetting', ['key' => $key])) Db::update('AppSetting', ['key' => $key], ['value' => $value]);
    else Db::insert('AppSetting', ['key' => $key, 'value' => $value]);
}

/** The slug shape of AdminService.slug(): name, then a base36 timestamp. */
function admin_slug(string $value): string
{
    $base = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($value)) ?? '', '-');
    $base = substr($base, 0, 40);
    return ($base !== '' ? $base : 'item') . '-' . base_convert((string) ms_now(), 10, 36);
}

// ---------------------------------------------------------------- overview

function admin_parse_day(string $value, bool $end): DateTimeImmutable
{
    $day = substr($value, 0, 10);
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $day)) fail(400, 'Enter a valid date.');
    $date = DateTimeImmutable::createFromFormat(
        'Y-m-d H:i:s.v',
        $day . ' ' . ($end ? '23:59:59.999' : '00:00:00.000'),
        new DateTimeZone('+05:30'),
    );
    if (!$date) fail(400, 'Enter a valid date.');
    return $date->setTimezone(new DateTimeZone('UTC'));
}

function admin_ist_day(DateTimeImmutable $date): string
{
    return $date->setTimezone(new DateTimeZone('Asia/Kolkata'))->format('Y-m-d');
}

function admin_sql_time(DateTimeImmutable $date): string
{
    return $date->format('Y-m-d H:i:s.v');
}

/** The reporting window, as AdminService.window() computes it: whole IST days, 30 by default. */
function admin_window(?string $from, ?string $to): array
{
    $end = $to ? admin_parse_day($to, true) : admin_parse_day(admin_ist_day(new DateTimeImmutable('now', new DateTimeZone('UTC'))), true);
    $start = $from ? admin_parse_day($from, false) : $end->modify('-29 days');
    if ($start > $end) fail(400, 'The start date must be before the end date.');
    return ['from' => $start, 'to' => $end];
}

function admin_overview(array $query): array
{
    $window = admin_window($query['from'] ?? null, $query['to'] ?? null);
    $lengthMs = ((float) $window['to']->format('U.v') - (float) $window['from']->format('U.v')) * 1000;
    $previous = [
        'from' => $window['from']->modify('-' . ((int) round($lengthMs) + 1) . ' milliseconds'),
        'to' => $window['from']->modify('-1 milliseconds'),
    ];
    $sellerId = $query['sellerId'] ?? null;

    // "Orders in this window", with the optional seller filter, as a reusable fragment.
    $sellerJoin = $sellerId ? ' AND EXISTS (SELECT 1 FROM `SellerOrder` sf WHERE sf.orderId = o.id AND sf.sellerId = ?)' : '';
    $inWindow = function (array $range) use ($sellerJoin, $sellerId): array {
        $params = [admin_sql_time($range['from']), admin_sql_time($range['to'])];
        if ($sellerId) $params[] = $sellerId;
        return ['o.createdAt >= ? AND o.createdAt <= ?' . $sellerJoin, $params];
    };

    [$whereNow, $paramsNow] = $inWindow($window);
    [$wherePrev, $paramsPrev] = $inWindow($previous);

    $revenue = Db::one(
        "SELECT COALESCE(SUM(o.grandTotalPaise), 0) AS total, COUNT(*) AS n, AVG(o.grandTotalPaise) AS average
         FROM `Order` o WHERE $whereNow AND " . ADMIN_PAID_STATUSES,
        $paramsNow,
    );
    $previousRevenue = Db::one(
        "SELECT COALESCE(SUM(o.grandTotalPaise), 0) AS total, COUNT(*) AS n
         FROM `Order` o WHERE $wherePrev AND " . ADMIN_PAID_STATUSES,
        $paramsPrev,
    );
    $orders = (int) Db::value("SELECT COUNT(*) FROM `Order` o WHERE $whereNow", $paramsNow);
    $previousOrders = (int) Db::value("SELECT COUNT(*) FROM `Order` o WHERE $wherePrev", $paramsPrev);

    $customers = (int) Db::value('SELECT COUNT(*) FROM `Customer`');
    $newCustomers = (int) Db::value(
        'SELECT COUNT(*) FROM `Customer` WHERE createdAt >= ? AND createdAt <= ?',
        [admin_sql_time($window['from']), admin_sql_time($window['to'])],
    );
    $previousNewCustomers = (int) Db::value(
        'SELECT COUNT(*) FROM `Customer` WHERE createdAt >= ? AND createdAt <= ?',
        [admin_sql_time($previous['from']), admin_sql_time($previous['to'])],
    );
    $activeSellers = (int) Db::value("SELECT COUNT(*) FROM `Seller` WHERE status = 'APPROVED'");
    $pendingSellers = (int) Db::value("SELECT COUNT(*) FROM `Seller` WHERE status = 'PENDING'");
    $products = (int) Db::value('SELECT COUNT(*) FROM `Product` WHERE deletedAt IS NULL');
    $activeProducts = (int) Db::value("SELECT COUNT(*) FROM `Product` WHERE deletedAt IS NULL AND status = 'ACTIVE'");
    $pendingProducts = (int) Db::value("SELECT COUNT(*) FROM `Product` WHERE deletedAt IS NULL AND status = 'PENDING_REVIEW'");
    $lowStock = (int) Db::value('SELECT COUNT(*) FROM `Inventory` WHERE onHand <= 5');
    $openTickets = (int) Db::value("SELECT COUNT(*) FROM `SupportTicket` WHERE status <> 'CLOSED'");

    $recentRows = Db::all(
        "SELECT o.id, o.number, o.grandTotalPaise, o.paymentMethod, o.status, o.createdAt, u.name AS customerName
         FROM `Order` o JOIN `Customer` c ON c.id = o.customerId JOIN `User` u ON u.id = c.userId
         WHERE $whereNow ORDER BY o.createdAt DESC LIMIT 8",
        $paramsNow,
    );
    $recent = array_map(function (array $row) {
        $payment = Db::value('SELECT status FROM `Payment` WHERE orderId = ? LIMIT 1', [$row['id']]);
        $title = Db::value(
            'SELECT i.title FROM `SellerOrder` so JOIN `OrderItem` i ON i.sellerOrderId = so.id
             WHERE so.orderId = ? LIMIT 1',
            [$row['id']],
        );
        return [
            'id' => $row['id'],
            'number' => $row['number'],
            'customer' => $row['customerName'],
            'product' => $title ?: 'Multiple items',
            'amountPaise' => (int) $row['grandTotalPaise'],
            'payment' => $payment ?: $row['paymentMethod'],
            'status' => $row['status'],
            'createdAt' => iso($row['createdAt']),
        ];
    }, $recentRows);

    $sellerOrders = Db::all(
        "SELECT so.status, so.createdAt, so.subtotalPaise FROM `SellerOrder` so
         JOIN `Order` o ON o.id = so.orderId WHERE $whereNow",
        $paramsNow,
    );
    $categoryRows = Db::all(
        "SELECT i.quantity, i.unitPricePaise, i.discountPaise, cat.id AS categoryId, cat.name AS categoryName, cat.imageUrl
         FROM `OrderItem` i
         JOIN `SellerOrder` so ON so.id = i.sellerOrderId
         JOIN `Order` o ON o.id = so.orderId
         JOIN `ProductVariant` v ON v.id = i.variantId
         JOIN `Product` p ON p.id = v.productId
         JOIN `Category` cat ON cat.id = p.categoryId
         WHERE $whereNow AND " . ADMIN_PAID_STATUSES,
        $paramsNow,
    );
    $commission = (int) Db::value(
        "SELECT COALESCE(SUM(i.commissionAmountPaise), 0) FROM `OrderItem` i
         JOIN `SellerOrder` so ON so.id = i.sellerOrderId JOIN `Order` o ON o.id = so.orderId
         WHERE $whereNow AND " . ADMIN_PAID_STATUSES,
        $paramsNow,
    );
    $refunds = (int) Db::value(
        'SELECT COALESCE(SUM(amountPaise), 0) FROM `Refund` WHERE createdAt >= ? AND createdAt <= ?',
        [admin_sql_time($window['from']), admin_sql_time($window['to'])],
    );

    $cancelled = 0;
    foreach ($sellerOrders as $row) {
        if ($row['status'] === 'CANCELLED' || $row['status'] === 'REJECTED_BY_SELLER') $cancelled++;
    }

    return [
        'from' => $window['from']->format('Y-m-d\TH:i:s.v\Z'),
        'to' => $window['to']->format('Y-m-d\TH:i:s.v\Z'),
        'orders' => $orders,
        'previousOrders' => $previousOrders,
        'revenuePaise' => (int) $revenue['total'],
        'previousRevenuePaise' => (int) $previousRevenue['total'],
        'paidOrders' => (int) $revenue['n'],
        'averageOrderPaise' => (int) round((float) ($revenue['average'] ?? 0)),
        'salesPaise' => (int) $revenue['total'],
        'customers' => $customers,
        'newCustomers' => $newCustomers,
        'previousNewCustomers' => $previousNewCustomers,
        'sellers' => $activeSellers,
        'activeSellers' => $activeSellers,
        'pendingSellers' => $pendingSellers,
        'products' => $products,
        'activeProducts' => $activeProducts,
        'pendingProducts' => $pendingProducts,
        'commissionPaise' => $commission,
        'refundsPaise' => $refunds,
        'lowStock' => $lowStock,
        'openTickets' => $openTickets,
        'cancelled' => $cancelled,
        'series' => admin_series($window['from'], $window['to'], $sellerOrders),
        'statuses' => admin_status_buckets($sellerOrders),
        'categories' => admin_categories_from_items($categoryRows),
        'recent' => $recent,
        'attention' => ['pendingSellers' => $pendingSellers, 'lowStock' => $lowStock, 'openTickets' => $openTickets],
    ];
}

function admin_series(DateTimeImmutable $from, DateTimeImmutable $to, array $rows): array
{
    $days = [];
    $index = [];
    $cursor = $from;
    while ($cursor <= $to && count($days) < 370) {
        $day = admin_ist_day($cursor);
        $index[$day] = count($days);
        $days[] = ['date' => $day, 'revenuePaise' => 0, 'orders' => 0];
        $cursor = $cursor->modify('+1 day');
    }
    foreach ($rows as $row) {
        $day = admin_ist_day(new DateTimeImmutable($row['createdAt'], new DateTimeZone('UTC')));
        if (!isset($index[$day])) continue;
        $slot = $index[$day];
        $days[$slot]['orders'] += 1;
        $days[$slot]['revenuePaise'] += (int) $row['subtotalPaise'];
    }
    return $days;
}

function admin_status_buckets(array $rows): array
{
    $buckets = [
        ['key' => 'delivered', 'label' => 'Delivered', 'count' => 0],
        ['key' => 'processing', 'label' => 'Processing', 'count' => 0],
        ['key' => 'shipped', 'label' => 'Shipped', 'count' => 0],
        ['key' => 'cancelled', 'label' => 'Cancelled', 'count' => 0],
        ['key' => 'returned', 'label' => 'Returned', 'count' => 0],
    ];
    $map = [
        'DELIVERED' => 0, 'PLACED' => 1, 'ACCEPTED' => 1, 'PACKED' => 1, 'PENDING_PAYMENT' => 1,
        'SHIPPED' => 2, 'OUT_FOR_DELIVERY' => 2, 'CANCELLED' => 3, 'REJECTED_BY_SELLER' => 3,
        'RETURN_REQUESTED' => 4, 'RETURN_APPROVED' => 4, 'RETURNED' => 4, 'REFUNDED' => 4,
    ];
    foreach ($rows as $row) {
        $slot = $map[$row['status']] ?? null;
        if ($slot !== null) $buckets[$slot]['count'] += 1;
    }
    return $buckets;
}

function admin_categories_from_items(array $items): array
{
    $totals = [];
    foreach ($items as $item) {
        $id = $item['categoryId'];
        $totals[$id] ??= ['id' => $id, 'name' => $item['categoryName'], 'imageUrl' => $item['imageUrl'], 'revenuePaise' => 0];
        $totals[$id]['revenuePaise'] += (int) $item['unitPricePaise'] * (int) $item['quantity'] - (int) $item['discountPaise'];
    }
    $out = array_values($totals);
    usort($out, fn ($a, $b) => $b['revenuePaise'] <=> $a['revenuePaise']);
    return array_slice($out, 0, 5);
}

// ---------------------------------------------------------------- shared shaping helpers

/** Groups rows by a column, so a list endpoint needs one query per relation instead of one per row. */
function admin_group_by(array $rows, string $key): array
{
    $out = [];
    foreach ($rows as $row) $out[$row[$key]][] = $row;
    return $out;
}

/** COUNT(*) per foreign key, for Prisma's `_count`. */
function admin_counts(string $table, string $column, array $ids, string $extra = ''): array
{
    if (!$ids) return [];
    $rows = Db::all(
        "SELECT `$column` AS k, COUNT(*) AS n FROM `$table` WHERE `$column` IN (" . in_list($ids) . ")$extra GROUP BY `$column`",
        array_values($ids),
    );
    $out = [];
    foreach ($rows as $row) $out[$row['k']] = (int) $row['n'];
    return $out;
}

/** The User fields the admin desk shows. Never the password hash. */
function admin_user_fields(array $row, string $prefix = 'u_'): array
{
    return [
        'name' => $row[$prefix . 'name'],
        'email' => $row[$prefix . 'email'],
        'phone' => $row[$prefix . 'phone'],
        'status' => $row[$prefix . 'status'] ?? null,
    ];
}

function admin_strip(array $row, array $keys): array
{
    return array_diff_key($row, array_flip($keys));
}

// ---------------------------------------------------------------- sellers, customers, products

function admin_sellers(): array
{
    $rows = Db::all(
        'SELECT s.*, u.name AS u_name, u.email AS u_email, u.phone AS u_phone, u.status AS u_status
         FROM `Seller` s JOIN `User` u ON u.id = s.userId ORDER BY s.createdAt DESC',
    );
    $ids = array_column($rows, 'id');
    $documents = $ids
        ? admin_group_by(Db::shapeAll('SellerDocument', Db::all(
            'SELECT * FROM `SellerDocument` WHERE sellerId IN (' . in_list($ids) . ')',
            $ids,
        )), 'sellerId')
        : [];
    $counts = admin_counts('Product', 'sellerId', $ids);
    return array_map(function (array $row) use ($documents, $counts) {
        $seller = Db::shape('Seller', admin_strip($row, ['u_name', 'u_email', 'u_phone', 'u_status']));
        $seller['user'] = admin_user_fields($row);
        $seller['documents'] = $documents[$row['id']] ?? [];
        $seller['_count'] = ['products' => $counts[$row['id']] ?? 0];
        return $seller;
    }, $rows);
}

function admin_customers(): array
{
    $rows = Db::all(
        'SELECT c.*, u.name AS u_name, u.email AS u_email, u.phone AS u_phone, u.status AS u_status
         FROM `Customer` c JOIN `User` u ON u.id = c.userId ORDER BY c.createdAt DESC',
    );
    $ids = array_column($rows, 'id');
    $flags = $ids
        ? admin_group_by(Db::shapeAll('FraudFlag', Db::all(
            'SELECT * FROM `FraudFlag` WHERE customerId IN (' . in_list($ids) . ')',
            $ids,
        )), 'customerId')
        : [];
    $counts = admin_counts('Order', 'customerId', $ids);
    return array_map(function (array $row) use ($flags, $counts) {
        $customer = Db::shape('Customer', admin_strip($row, ['u_name', 'u_email', 'u_phone', 'u_status']));
        $customer['user'] = admin_user_fields($row);
        $customer['fraudFlags'] = $flags[$row['id']] ?? [];
        $customer['_count'] = ['orders' => $counts[$row['id']] ?? 0];
        return $customer;
    }, $rows);
}

function admin_customer(string $id): array
{
    $row = Db::one(
        'SELECT c.*, u.name AS u_name, u.email AS u_email, u.phone AS u_phone, u.status AS u_status
         FROM `Customer` c JOIN `User` u ON u.id = c.userId WHERE c.id = ? LIMIT 1',
        [$id],
    );
    if (!$row) fail(404, 'Customer was not found.');
    $customer = Db::shape('Customer', admin_strip($row, ['u_name', 'u_email', 'u_phone', 'u_status']));
    $customer['user'] = admin_user_fields($row);
    $orders = Db::all(
        'SELECT id, number, status, grandTotalPaise, createdAt FROM `Order`
         WHERE customerId = ? ORDER BY createdAt DESC LIMIT 20',
        [$id],
    );
    $customer['orders'] = array_map(fn ($order) => [
        'id' => $order['id'],
        'number' => $order['number'],
        'status' => $order['status'],
        'grandTotalPaise' => (int) $order['grandTotalPaise'],
        'createdAt' => iso($order['createdAt']),
    ], $orders);
    return $customer;
}

function admin_products(): array
{
    $rows = Db::shapeAll('Product', Db::all(
        'SELECT * FROM `Product` WHERE deletedAt IS NULL ORDER BY createdAt DESC',
    ));
    if (!$rows) return [];
    $sellerIds = array_values(array_unique(array_column($rows, 'sellerId')));
    $categoryIds = array_values(array_unique(array_column($rows, 'categoryId')));
    $productIds = array_column($rows, 'id');
    $sellers = [];
    foreach (Db::shapeAll('Seller', Db::all('SELECT * FROM `Seller` WHERE id IN (' . in_list($sellerIds) . ')', $sellerIds)) as $seller) {
        $sellers[$seller['id']] = $seller;
    }
    $categories = [];
    foreach (Db::shapeAll('Category', Db::all('SELECT * FROM `Category` WHERE id IN (' . in_list($categoryIds) . ')', $categoryIds)) as $category) {
        $categories[$category['id']] = $category;
    }
    $images = admin_group_by(Db::shapeAll('ProductImage', Db::all(
        'SELECT * FROM `ProductImage` WHERE productId IN (' . in_list($productIds) . ')',
        $productIds,
    )), 'productId');
    $variants = admin_group_by(Db::shapeAll('ProductVariant', Db::all(
        'SELECT * FROM `ProductVariant` WHERE productId IN (' . in_list($productIds) . ')',
        $productIds,
    )), 'productId');
    return array_map(function (array $product) use ($sellers, $categories, $images, $variants) {
        $product['seller'] = $sellers[$product['sellerId']] ?? null;
        $product['category'] = $categories[$product['categoryId']] ?? null;
        $product['images'] = array_slice($images[$product['id']] ?? [], 0, 1);
        $product['variants'] = array_slice($variants[$product['id']] ?? [], 0, 1);
        return $product;
    }, $rows);
}

function admin_inventory(): array
{
    $rows = Db::all(
        'SELECT inv.*, ' . Db::cols('ProductVariant', 'v') . ', ' . Db::cols('Product', 'p') . ', ' . Db::cols('Seller', 's') . '
         FROM `Inventory` inv
         JOIN `ProductVariant` v ON v.id = inv.variantId
         JOIN `Product` p ON p.id = v.productId
         JOIN `Seller` s ON s.id = p.sellerId
         ORDER BY inv.onHand ASC',
    );
    return array_map(function (array $row) {
        $variant = Db::pick('ProductVariant', $row, 'v');
        $product = Db::pick('Product', $row, 'p');
        $product['seller'] = Db::pick('Seller', $row, 's');
        $variant['product'] = $product;
        $inventory = Db::shape('Inventory', array_filter(
            $row,
            fn ($key) => !str_contains($key, '.'),
            ARRAY_FILTER_USE_KEY,
        ));
        $inventory['variant'] = $variant;
        return $inventory;
    }, $rows);
}

function admin_orders(): array
{
    $orders = Db::shapeAll('Order', Db::all('SELECT * FROM `Order` ORDER BY createdAt DESC LIMIT 50'));
    if (!$orders) return [];
    $orderIds = array_column($orders, 'id');
    $customerIds = array_values(array_unique(array_column($orders, 'customerId')));
    $customers = [];
    foreach (Db::all(
        'SELECT c.*, u.name AS u_name, u.email AS u_email, u.phone AS u_phone
         FROM `Customer` c JOIN `User` u ON u.id = c.userId WHERE c.id IN (' . in_list($customerIds) . ')',
        $customerIds,
    ) as $row) {
        $customer = Db::shape('Customer', admin_strip($row, ['u_name', 'u_email', 'u_phone']));
        $customer['user'] = ['name' => $row['u_name'], 'email' => $row['u_email'], 'phone' => $row['u_phone']];
        $customers[$row['id']] = $customer;
    }
    $sellerOrderRows = Db::all(
        'SELECT so.*, s.businessName AS s_businessName FROM `SellerOrder` so
         JOIN `Seller` s ON s.id = so.sellerId WHERE so.orderId IN (' . in_list($orderIds) . ')',
        $orderIds,
    );
    $sellerOrderIds = array_column($sellerOrderRows, 'id');
    $items = $sellerOrderIds
        ? admin_group_by(Db::shapeAll('OrderItem', Db::all(
            'SELECT * FROM `OrderItem` WHERE sellerOrderId IN (' . in_list($sellerOrderIds) . ')',
            $sellerOrderIds,
        )), 'sellerOrderId')
        : [];
    $sellerOrders = admin_group_by(array_map(function (array $row) use ($items) {
        $part = Db::shape('SellerOrder', admin_strip($row, ['s_businessName']));
        $part['seller'] = ['businessName' => $row['s_businessName']];
        $part['items'] = $items[$row['id']] ?? [];
        $part['allowedNext'] = SELLER_TRANSITIONS[$row['status']] ?? [];
        return $part;
    }, $sellerOrderRows), 'orderId');
    $payments = admin_group_by(Db::all(
        'SELECT orderId, status, method, amountPaise FROM `Payment` WHERE orderId IN (' . in_list($orderIds) . ')',
        $orderIds,
    ), 'orderId');
    return array_map(function (array $order) use ($customers, $sellerOrders, $payments) {
        $order['customer'] = $customers[$order['customerId']] ?? null;
        $order['sellerOrders'] = $sellerOrders[$order['id']] ?? [];
        $order['payments'] = array_map(fn ($p) => [
            'status' => $p['status'],
            'method' => $p['method'],
            'amountPaise' => (int) $p['amountPaise'],
        ], $payments[$order['id']] ?? []);
        return $order;
    }, $orders);
}

// ---------------------------------------------------------------- the rest of the lists

function admin_tickets(): array
{
    $rows = Db::all(
        'SELECT t.*, u.name AS u_name, u.email AS u_email, u.phone AS u_phone, ' . Db::cols('Customer', 'c') . '
         FROM `SupportTicket` t JOIN `Customer` c ON c.id = t.customerId JOIN `User` u ON u.id = c.userId
         ORDER BY t.updatedAt DESC LIMIT 50',
    );
    return array_map(function (array $row) {
        $ticket = Db::shape('SupportTicket', array_filter(
            admin_strip($row, ['u_name', 'u_email', 'u_phone']),
            fn ($key) => !str_contains($key, '.'),
            ARRAY_FILTER_USE_KEY,
        ));
        $customer = Db::pick('Customer', $row, 'c');
        $customer['user'] = ['name' => $row['u_name'], 'email' => $row['u_email'], 'phone' => $row['u_phone']];
        $ticket['customer'] = $customer;
        return $ticket;
    }, $rows);
}

function admin_payments(): array
{
    $payments = Db::shapeAll('Payment', Db::all('SELECT * FROM `Payment` ORDER BY createdAt DESC LIMIT 50'));
    if (!$payments) return [];
    $orderIds = array_values(array_unique(array_column($payments, 'orderId')));
    $paymentIds = array_column($payments, 'id');
    $orders = [];
    foreach (Db::shapeAll('Order', Db::all('SELECT * FROM `Order` WHERE id IN (' . in_list($orderIds) . ')', $orderIds)) as $order) {
        $orders[$order['id']] = $order;
    }
    $refunds = admin_group_by(Db::shapeAll('Refund', Db::all(
        'SELECT * FROM `Refund` WHERE paymentId IN (' . in_list($paymentIds) . ')',
        $paymentIds,
    )), 'paymentId');
    return array_map(function (array $payment) use ($orders, $refunds) {
        $payment['order'] = $orders[$payment['orderId']] ?? null;
        $payment['refunds'] = $refunds[$payment['id']] ?? [];
        return $payment;
    }, $payments);
}

function admin_audit_log(): array
{
    // The Node API includes the whole actor row here, password hash and all. This port sends the
    // fields the desk shows instead; a hash has no business leaving the database.
    $rows = Db::all(
        'SELECT a.*, u.id AS u_id, u.name AS u_name, u.email AS u_email, u.phone AS u_phone, u.status AS u_status
         FROM `AuditLog` a LEFT JOIN `User` u ON u.id = a.actorId ORDER BY a.createdAt DESC LIMIT 100',
    );
    return array_map(function (array $row) {
        $entry = Db::shape('AuditLog', admin_strip($row, ['u_id', 'u_name', 'u_email', 'u_phone', 'u_status']));
        $entry['actor'] = $row['u_id'] === null ? null : ['id' => $row['u_id']] + admin_user_fields($row);
        return $entry;
    }, $rows);
}

function admin_rewards(): array
{
    $keys = ['pointsPerHundredRupees', 'pointValuePaise', 'rewardCapBps', 'referralPoints', 'referralWelcomePoints', 'rewardsEnabled', 'rewardsExpiryDays'];
    $settings = [];
    foreach (Db::all('SELECT * FROM `AppSetting` WHERE `key` IN (' . in_list($keys) . ')', $keys) as $row) {
        $settings[$row['key']] = json_decode((string) $row['value'], true);
    }
    $accounts = Db::one('SELECT COALESCE(SUM(balance), 0) AS total, COUNT(*) AS n FROM `RewardAccount`');
    $rows = Db::all(
        'SELECT t.*, u.name AS u_name FROM `RewardTransaction` t
         JOIN `RewardAccount` ra ON ra.id = t.accountId
         JOIN `Customer` c ON c.id = ra.customerId
         JOIN `User` u ON u.id = c.userId
         ORDER BY t.createdAt DESC LIMIT 40',
    );
    return [
        'settings' => (object) $settings,
        'holders' => (int) $accounts['n'],
        'outstandingPoints' => (int) $accounts['total'],
        'transactions' => array_map(fn ($row) => [
            'id' => $row['id'],
            'type' => $row['type'],
            'points' => (int) $row['points'],
            'memo' => $row['memo'],
            'orderId' => $row['orderId'],
            'createdAt' => iso($row['createdAt']),
            'customer' => $row['u_name'],
        ], $rows),
    ];
}

function admin_buy_later(): array
{
    $keys = ['buyLaterEnabled', 'buyLaterProviderName'];
    $settings = [];
    foreach (Db::all('SELECT * FROM `AppSetting` WHERE `key` IN (' . in_list($keys) . ')', $keys) as $row) {
        $settings[$row['key']] = json_decode((string) $row['value'], true);
    }
    $rows = Db::all(
        'SELECT b.*, u.name AS u_name, u.email AS u_email FROM `BuyLaterApplication` b
         JOIN `Customer` c ON c.id = b.customerId JOIN `User` u ON u.id = c.userId
         ORDER BY b.createdAt DESC LIMIT 50',
    );
    return [
        'providerConnected' => false,
        'checkoutAvailable' => false,
        'settings' => (object) $settings,
        'applications' => array_map(fn ($row) => [
            'id' => $row['id'],
            'status' => $row['status'],
            'createdAt' => iso($row['createdAt']),
            'customer' => $row['u_name'],
            'email' => $row['u_email'],
        ], $rows),
    ];
}

function admin_read_announcements(): array
{
    $row = Db::find('AppSetting', ['key' => 'adminAnnouncements']);
    $value = $row['value'] ?? null;
    if (!is_array($value)) return [];
    return array_values(array_filter($value, fn ($item) => is_array($item)
        && is_string($item['id'] ?? null) && is_string($item['title'] ?? null) && is_string($item['body'] ?? null)));
}

function admin_categories(): array
{
    $rows = Db::shapeAll('Category', Db::all('SELECT * FROM `Category` WHERE deletedAt IS NULL ORDER BY name ASC'));
    if (!$rows) return [];
    $ids = array_column($rows, 'id');
    $names = [];
    foreach (Db::all('SELECT id, name FROM `Category`') as $row) $names[$row['id']] = $row['name'];
    $products = admin_counts('Product', 'categoryId', $ids);
    $children = admin_counts('Category', 'parentId', $ids);
    return array_map(function (array $category) use ($names, $products, $children) {
        $category['parent'] = $category['parentId'] === null ? null : ['name' => $names[$category['parentId']] ?? null];
        $category['_count'] = [
            'products' => $products[$category['id']] ?? 0,
            'children' => $children[$category['id']] ?? 0,
        ];
        return $category;
    }, $rows);
}

function admin_reviews(): array
{
    $rows = Db::all(
        'SELECT r.*, u.name AS u_name, ' . Db::cols('Customer', 'c') . ' FROM `Review` r
         JOIN `Customer` c ON c.id = r.customerId JOIN `User` u ON u.id = c.userId
         ORDER BY r.createdAt DESC LIMIT 50',
    );
    return array_map(function (array $row) {
        $review = Db::shape('Review', array_filter(
            admin_strip($row, ['u_name']),
            fn ($key) => !str_contains($key, '.'),
            ARRAY_FILTER_USE_KEY,
        ));
        $customer = Db::pick('Customer', $row, 'c');
        $customer['user'] = ['name' => $row['u_name']];
        $review['customer'] = $customer;
        return $review;
    }, $rows);
}

function admin_referrals(): array
{
    $rows = Db::all(
        'SELECT r.*, u.name AS u_name, ' . Db::cols('Customer', 'c') . ' FROM `Referral` r
         JOIN `Customer` c ON c.id = r.referredId JOIN `User` u ON u.id = c.userId
         ORDER BY r.createdAt DESC LIMIT 50',
    );
    return array_map(function (array $row) {
        $referral = Db::shape('Referral', array_filter(
            admin_strip($row, ['u_name']),
            fn ($key) => !str_contains($key, '.'),
            ARRAY_FILTER_USE_KEY,
        ));
        $customer = Db::pick('Customer', $row, 'c');
        $customer['user'] = ['name' => $row['u_name']];
        $referral['referred'] = $customer;
        return $referral;
    }, $rows);
}

function admin_referral_codes(): array
{
    $rows = Db::all(
        'SELECT rc.*, u.name AS u_name, ' . Db::cols('Customer', 'c') . ' FROM `ReferralCode` rc
         JOIN `Customer` c ON c.id = rc.customerId JOIN `User` u ON u.id = c.userId
         ORDER BY rc.createdAt DESC',
    );
    return array_map(function (array $row) {
        $code = Db::shape('ReferralCode', array_filter(
            admin_strip($row, ['u_name']),
            fn ($key) => !str_contains($key, '.'),
            ARRAY_FILTER_USE_KEY,
        ));
        $customer = Db::pick('Customer', $row, 'c');
        $customer['user'] = ['name' => $row['u_name']];
        $code['customer'] = $customer;
        return $code;
    }, $rows);
}

function admin_roles(): array
{
    $roles = Db::shapeAll('Role', Db::all('SELECT * FROM `Role` ORDER BY name ASC'));
    if (!$roles) return [];
    $ids = array_column($roles, 'id');
    $permissionRows = Db::all(
        'SELECT rp.roleId, rp.permissionId, p.`key` AS p_key FROM `RolePermission` rp
         JOIN `Permission` p ON p.id = rp.permissionId WHERE rp.roleId IN (' . in_list($ids) . ')',
        $ids,
    );
    $permissions = admin_group_by($permissionRows, 'roleId');
    $users = admin_counts('UserRole', 'roleId', $ids);
    return array_map(function (array $role) use ($permissions, $users) {
        $role['permissions'] = array_map(fn ($row) => [
            'roleId' => $row['roleId'],
            'permissionId' => $row['permissionId'],
            'permission' => ['id' => $row['permissionId'], 'key' => $row['p_key']],
        ], $permissions[$role['id']] ?? []);
        $role['_count'] = ['users' => $users[$role['id']] ?? 0];
        return $role;
    }, $roles);
}

function admin_search(string $q): array
{
    $query = trim($q);
    if (mb_strlen($query) < 2) return ['orders' => [], 'products' => [], 'sellers' => [], 'customers' => []];
    $like = '%' . addcslashes($query, '%_\\') . '%';
    return [
        'orders' => array_map(fn ($row) => [
            'id' => $row['id'], 'number' => $row['number'], 'status' => $row['status'],
            'grandTotalPaise' => (int) $row['grandTotalPaise'],
        ], Db::all('SELECT id, number, status, grandTotalPaise FROM `Order` WHERE number LIKE ? LIMIT 8', [$like])),
        'products' => Db::all('SELECT id, title, status FROM `Product` WHERE deletedAt IS NULL AND title LIKE ? LIMIT 8', [$like]),
        'sellers' => Db::all('SELECT id, businessName, status FROM `Seller` WHERE businessName LIKE ? LIMIT 8', [$like]),
        'customers' => Db::all(
            'SELECT c.id, u.name, u.email FROM `Customer` c JOIN `User` u ON u.id = c.userId WHERE u.name LIKE ? LIMIT 8',
            [$like],
        ),
    ];
}

function admin_sales_csv(): string
{
    $rows = Db::all(
        "SELECT so.id, so.status, so.subtotalPaise, so.createdAt, o.number, s.businessName
         FROM `SellerOrder` so JOIN `Order` o ON o.id = so.orderId JOIN `Seller` s ON s.id = so.sellerId
         WHERE so.status NOT IN ('PENDING_PAYMENT', 'CANCELLED', 'REJECTED_BY_SELLER')",
    );
    $lines = ['order,seller,status,subtotal_paise,commission_paise,created_at'];
    foreach ($rows as $row) {
        $commission = (int) Db::value(
            'SELECT COALESCE(SUM(commissionAmountPaise), 0) FROM `OrderItem` WHERE sellerOrderId = ?',
            [$row['id']],
        );
        $lines[] = implode(',', [
            $row['number'], $row['businessName'], $row['status'],
            (int) $row['subtotalPaise'], $commission, iso($row['createdAt']),
        ]);
    }
    return implode("\n", $lines);
}

// ---------------------------------------------------------------- writes

function admin_decide(array $actor, string $sellerId, string $status, ?int $commissionRateBps, ?string $reason): array
{
    $before = Db::find('Seller', ['id' => $sellerId]);
    if (!$before) fail(404, 'Seller was not found.');
    $data = ['status' => $status, 'commissionRateBps' => $commissionRateBps ?? $before['commissionRateBps']];
    // Prisma skips an undefined field, so an absent reason must leave the stored one alone.
    if ($reason !== null) $data['rejectionReason'] = $reason;
    Db::update('Seller', ['id' => $sellerId], $data);
    $seller = Db::find('Seller', ['id' => $sellerId]);
    admin_audit(
        $actor['id'],
        'seller.' . strtolower($status),
        'seller',
        $sellerId,
        ['status' => $status, 'commissionRateBps' => $seller['commissionRateBps'], 'reason' => $reason],
        ['status' => $before['status'], 'commissionRateBps' => $before['commissionRateBps']],
    );
    if ($status === 'BLOCKED') {
        Db::exec(
            "UPDATE `Product` SET status = 'ARCHIVED', updatedAt = ? WHERE sellerId = ? AND status = 'ACTIVE'",
            [now(), $sellerId],
        );
    }
    notify($seller['userId'], 'Seller account updated', $reason ?: 'Your seller account is now ' . strtolower($status) . '.');
    return $seller;
}

function admin_adjust_stock(array $actor, string $variantId, mixed $delta, string $reason): array
{
    if (!is_int($delta) || $delta === 0 || abs($delta) > 10000) {
        fail(400, 'Enter a stock change between -10000 and 10000, other than zero.');
    }
    if (mb_strlen(trim($reason)) < 3) fail(400, 'A reason is required.');
    return Db::transaction(function () use ($actor, $variantId, $delta, $reason) {
        $row = Db::find('Inventory', ['variantId' => $variantId]);
        if (!$row) fail(404, 'Inventory was not found.');
        $onHand = (int) $row['onHand'] + $delta;
        if ($onHand < 0) fail(400, 'Stock cannot go below zero.');
        Db::update('Inventory', ['id' => $row['id']], ['onHand' => $onHand]);
        Db::insert('StockMovement', [
            'variantId' => $variantId,
            'type' => 'ADJUSTMENT',
            'onHandDelta' => $delta,
            'reason' => trim($reason),
            'actorId' => $actor['id'],
        ]);
        admin_audit($actor['id'], 'inventory.adjust', 'inventory', $variantId, [
            'delta' => $delta, 'onHand' => $onHand, 'reason' => trim($reason),
        ]);
        return ['onHand' => $onHand];
    });
}

function admin_create_product(array $actor, array $body): array
{
    $title = trim((string) ($body['title'] ?? ''));
    $sellerId = (string) ($body['sellerId'] ?? '');
    $categoryId = (string) ($body['categoryId'] ?? '');
    $pricePaise = $body['pricePaise'] ?? null;
    $mrpPaise = $body['mrpPaise'] ?? null;
    $stock = $body['stock'] ?? 0;
    if (mb_strlen($title) < 2) fail(400, 'Enter a product title.');
    if (!is_int($pricePaise) || $pricePaise < 1) fail(400, 'Enter a price in paise.');
    if (!is_int($mrpPaise) || $mrpPaise < $pricePaise) fail(400, 'MRP must be at least the selling price.');
    if (!is_int($stock) || $stock < 0 || $stock > 100000) fail(400, 'Enter a stock quantity from 0 to 100000.');
    $seller = Db::find('Seller', ['id' => $sellerId]);
    if (!$seller || $seller['status'] !== 'APPROVED') fail(400, 'Choose an approved seller.');
    $category = Db::one('SELECT * FROM `Category` WHERE id = ? AND deletedAt IS NULL LIMIT 1', [$categoryId]);
    if (!$category) fail(400, 'Choose a category.');
    $slug = admin_slug($title);
    $sku = 'KR-' . strtoupper(substr($slug, 0, 12));
    return Db::transaction(function () use ($actor, $body, $title, $sellerId, $categoryId, $slug, $sku, $pricePaise, $mrpPaise, $stock) {
        $product = Db::insert('Product', [
            'sellerId' => $sellerId,
            'categoryId' => $categoryId,
            'title' => $title,
            'slug' => $slug,
            'description' => trim((string) ($body['description'] ?? '')),
            'status' => 'PENDING_REVIEW',
        ]);
        $imageUrl = trim((string) ($body['imageUrl'] ?? ''));
        if ($imageUrl !== '') {
            Db::insert('ProductImage', ['productId' => $product['id'], 'url' => $imageUrl, 'alt' => $title]);
        }
        $variant = Db::insert('ProductVariant', [
            'productId' => $product['id'],
            'sku' => $sku,
            'label' => 'Default',
            'pricePaise' => $pricePaise,
            'mrpPaise' => $mrpPaise,
        ]);
        Db::insert('Inventory', ['variantId' => $variant['id'], 'onHand' => $stock]);
        admin_audit($actor['id'], 'product.create', 'product', $product['id'], [
            'title' => $title, 'sellerId' => $sellerId, 'pricePaise' => $pricePaise, 'stock' => $stock,
        ]);
        $created = Db::find('Product', ['id' => $product['id']]);
        $created['variants'] = [Db::find('ProductVariant', ['id' => $variant['id']])];
        return $created;
    });
}

function admin_update_product(array $actor, string $id, array $body): array
{
    $product = Db::one('SELECT * FROM `Product` WHERE id = ? AND deletedAt IS NULL LIMIT 1', [$id]);
    if (!$product) fail(404, 'Product was not found.');
    $pricePaise = $body['pricePaise'] ?? null;
    $mrpPaise = $body['mrpPaise'] ?? null;
    if ($pricePaise !== null && (!is_int($pricePaise) || $pricePaise < 1)) fail(400, 'Enter a price in paise.');
    if ($mrpPaise !== null && $pricePaise !== null && $mrpPaise < $pricePaise) fail(400, 'MRP must be at least the selling price.');
    return Db::transaction(function () use ($actor, $id, $body, $pricePaise, $mrpPaise) {
        $data = [];
        $title = isset($body['title']) ? trim((string) $body['title']) : '';
        if ($title !== '') $data['title'] = $title;
        if (array_key_exists('description', $body)) $data['description'] = trim((string) $body['description']);
        if ($data) Db::update('Product', ['id' => $id], $data);
        $variant = Db::one('SELECT * FROM `ProductVariant` WHERE productId = ? LIMIT 1', [$id]);
        if ($variant && ($pricePaise !== null || $mrpPaise !== null)) {
            $variantData = [];
            if ($pricePaise !== null) $variantData['pricePaise'] = $pricePaise;
            if ($mrpPaise !== null) $variantData['mrpPaise'] = $mrpPaise;
            Db::update('ProductVariant', ['id' => $variant['id']], $variantData);
        }
        admin_audit($actor['id'], 'product.update', 'product', $id, [
            'title' => $body['title'] ?? null, 'pricePaise' => $pricePaise, 'mrpPaise' => $mrpPaise,
        ]);
        return Db::find('Product', ['id' => $id]);
    });
}

function admin_remove_product(array $actor, string $id): array
{
    $product = Db::one('SELECT * FROM `Product` WHERE id = ? AND deletedAt IS NULL LIMIT 1', [$id]);
    if (!$product) fail(404, 'Product was not found.');
    Db::update('Product', ['id' => $id], ['deletedAt' => now(), 'status' => 'ARCHIVED']);
    admin_audit($actor['id'], 'product.delete', 'product', $id);
    return ['ok' => true];
}

function admin_create_category(array $actor, array $body): array
{
    $name = trim((string) ($body['name'] ?? ''));
    if (mb_strlen($name) < 2) fail(400, 'Enter a category name.');
    $parentId = $body['parentId'] ?? null;
    if ($parentId) {
        $parent = Db::one('SELECT id FROM `Category` WHERE id = ? AND deletedAt IS NULL LIMIT 1', [$parentId]);
        if (!$parent) fail(400, 'Choose a parent category.');
    }
    $imageUrl = isset($body['imageUrl']) ? trim((string) $body['imageUrl']) : '';
    $category = Db::insert('Category', [
        'name' => $name,
        'slug' => admin_slug($name),
        'parentId' => $parentId ?: null,
        'imageUrl' => $imageUrl !== '' ? $imageUrl : null,
    ]);
    admin_audit($actor['id'], 'category.create', 'category', $category['id'], ['name' => $name]);
    return Db::find('Category', ['id' => $category['id']]);
}

function admin_update_category(array $actor, string $id, array $body): array
{
    $current = Db::one('SELECT * FROM `Category` WHERE id = ? AND deletedAt IS NULL LIMIT 1', [$id]);
    if (!$current) fail(404, 'Category was not found.');
    if (($body['parentId'] ?? null) === $id) fail(400, 'A category cannot contain itself.');
    $data = [];
    $name = isset($body['name']) ? trim((string) $body['name']) : '';
    if ($name !== '') $data['name'] = $name;
    if (array_key_exists('parentId', $body)) $data['parentId'] = $body['parentId'] ?: null;
    if (array_key_exists('imageUrl', $body)) {
        $imageUrl = trim((string) $body['imageUrl']);
        $data['imageUrl'] = $imageUrl !== '' ? $imageUrl : null;
    }
    if ($data) Db::update('Category', ['id' => $id], $data);
    $category = Db::find('Category', ['id' => $id]);
    admin_audit($actor['id'], 'category.update', 'category', $id, ['name' => $category['name']]);
    return $category;
}

function admin_remove_category(array $actor, string $id): array
{
    $products = (int) Db::value('SELECT COUNT(*) FROM `Product` WHERE categoryId = ? AND deletedAt IS NULL', [$id]);
    $children = (int) Db::value('SELECT COUNT(*) FROM `Category` WHERE parentId = ? AND deletedAt IS NULL', [$id]);
    if ($products || $children) fail(400, 'Move products and subcategories before deleting this category.');
    Db::update('Category', ['id' => $id], ['deletedAt' => now()]);
    admin_audit($actor['id'], 'category.delete', 'category', $id);
    return ['ok' => true];
}

function admin_create_coupon(array $body): array
{
    $input = V::check($body, [
        'code' => V::string(3, 40),
        'type' => V::enum(['PERCENT', 'FLAT']),
        'value' => V::int(1),
        'minOrderPaise' => V::int(0, PHP_INT_MAX, true),
        'maxDiscountPaise' => V::int(1, PHP_INT_MAX, true),
        'perUserLimit' => V::int(1, PHP_INT_MAX, true),
        'usageLimit' => V::int(1, PHP_INT_MAX, true),
        'startsAt' => V::string(1),
        'endsAt' => V::string(1),
    ]);
    $coupon = Db::insert('Coupon', [
        'code' => strtoupper($input['code']),
        'type' => $input['type'],
        'value' => $input['value'],
        'minOrderPaise' => $input['minOrderPaise'] ?? 0,
        'maxDiscountPaise' => $input['maxDiscountPaise'] ?? null,
        'perUserLimit' => $input['perUserLimit'] ?? 1,
        'usageLimit' => $input['usageLimit'] ?? null,
        'startsAt' => admin_to_datetime($input['startsAt']),
        'endsAt' => admin_to_datetime($input['endsAt']),
    ]);
    return Db::find('Coupon', ['id' => $coupon['id']]);
}

function admin_to_datetime(string $value): string
{
    try {
        return (new DateTimeImmutable($value))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s.v');
    } catch (Throwable) {
        fail(400, 'Enter a valid date.');
    }
}

function admin_set_coupon_active(array $actor, string $id, bool $active): array
{
    if (!Db::find('Coupon', ['id' => $id])) fail(404, 'Coupon was not found.');
    Db::update('Coupon', ['id' => $id], ['active' => $active]);
    admin_audit($actor['id'], $active ? 'coupon.activate' : 'coupon.deactivate', 'coupon', $id);
    return Db::find('Coupon', ['id' => $id]);
}

function admin_update_rewards(array $actor, array $body): array
{
    $limits = [
        'pointsPerHundredRupees' => [0, 1000],
        'pointValuePaise' => [1, 10000],
        'rewardCapBps' => [0, 10000],
        'referralPoints' => [0, 100000],
        'referralWelcomePoints' => [0, 100000],
        'rewardsEnabled' => [0, 1],
        'rewardsExpiryDays' => [0, 3650],
    ];
    $after = [];
    foreach ($limits as $key => $range) {
        if (!array_key_exists($key, $body)) continue;
        $value = $body[$key];
        if (!is_int($value) || $value < $range[0] || $value > $range[1]) {
            fail(400, "$key must be a whole number from $range[0] to $range[1].");
        }
        $after[$key] = $value;
        admin_setting_put($key, $value);
    }
    if (!$after) fail(400, 'Choose a reward setting to update.');
    admin_audit($actor['id'], 'rewards.settings', 'AppSetting', 'rewards', $after);
    return admin_rewards();
}

function admin_update_buy_later(array $actor, array $body): array
{
    $after = [];
    if (array_key_exists('enabled', $body)) {
        if ($body['enabled'] !== 0 && $body['enabled'] !== 1) fail(400, 'enabled must be 0 or 1.');
        $after['buyLaterEnabled'] = $body['enabled'];
        admin_setting_put('buyLaterEnabled', $body['enabled']);
    }
    if (array_key_exists('providerName', $body)) {
        $name = mb_substr(trim((string) $body['providerName']), 0, 80);
        $after['buyLaterProviderName'] = $name;
        admin_setting_put('buyLaterProviderName', $name);
    }
    if (!$after) fail(400, 'Choose a Buy Later setting to update.');
    admin_audit($actor['id'], 'buy-later.settings', 'AppSetting', 'buy-later', $after);
    return admin_buy_later();
}

function admin_save_announcement(array $actor, array $body): array
{
    $title = trim((string) ($body['title'] ?? ''));
    $text = trim((string) ($body['body'] ?? ''));
    if (mb_strlen($title) < 3 || mb_strlen($title) > 80) fail(400, 'Give the announcement a title of 3 to 80 characters.');
    if (mb_strlen($text) < 3 || mb_strlen($text) > 280) fail(400, 'Write an announcement between 3 and 280 characters.');
    $rows = admin_read_announcements();
    $id = (string) ($body['id'] ?? '');
    if ($id === '') $id = 'ann_' . base_convert((string) ms_now(), 10, 36);
    $next = [
        'id' => $id,
        'title' => $title,
        'body' => $text,
        'published' => (bool) ($body['published'] ?? false),
        'updatedAt' => gmdate('Y-m-d\TH:i:s') . '.000Z',
    ];
    $found = false;
    foreach ($rows as $index => $row) {
        if ($row['id'] === $id) {
            $rows[$index] = $next;
            $found = true;
            break;
        }
    }
    if (!$found) array_unshift($rows, $next);
    admin_setting_put('adminAnnouncements', $rows);
    admin_audit($actor['id'], 'announcement.save', 'AppSetting', $id, $next);
    return $rows;
}

function admin_delete_announcement(array $actor, string $id): array
{
    $rows = array_values(array_filter(admin_read_announcements(), fn ($row) => $row['id'] !== $id));
    admin_setting_put('adminAnnouncements', $rows);
    admin_audit($actor['id'], 'announcement.delete', 'AppSetting', $id);
    return $rows;
}

function admin_close_ticket(array $actor, string $id): array
{
    if (!Db::find('SupportTicket', ['id' => $id])) fail(404, 'Ticket was not found.');
    Db::update('SupportTicket', ['id' => $id], ['status' => 'CLOSED']);
    admin_audit($actor['id'], 'ticket.close', 'support_ticket', $id);
    return Db::find('SupportTicket', ['id' => $id]);
}

function admin_run_payouts(array $actor): array
{
    $earnings = Db::findAll('SellerEarning', ['status' => 'AVAILABLE']);
    $bySeller = admin_group_by($earnings, 'sellerId');
    $payouts = [];
    foreach ($bySeller as $sellerId => $rows) {
        $amountPaise = 0;
        foreach ($rows as $row) $amountPaise += (int) $row['amountPaise'];
        $payout = Db::insert('Payout', [
            'sellerId' => $sellerId,
            'amountPaise' => $amountPaise,
            'status' => 'PROCESSING',
        ]);
        foreach ($rows as $row) {
            Db::insert('PayoutItem', ['payoutId' => $payout['id'], 'earningId' => $row['id']]);
        }
        $ids = array_column($rows, 'id');
        Db::exec(
            'UPDATE `SellerEarning` SET status = ?, updatedAt = ? WHERE id IN (' . in_list($ids) . ')',
            array_merge(['IN_PAYOUT', now()], $ids),
        );
        $payouts[] = Db::find('Payout', ['id' => $payout['id']]);
    }
    admin_audit($actor['id'], 'payout.batch', 'payout', 'batch', ['count' => count($payouts)]);
    return $payouts;
}

function admin_mark_payout_paid(array $actor, string $payoutId, string $reference): array
{
    if (!Db::find('Payout', ['id' => $payoutId])) fail(404, 'Payout was not found.');
    Db::update('Payout', ['id' => $payoutId], ['status' => 'PAID', 'reference' => $reference]);
    $payout = Db::find('Payout', ['id' => $payoutId]);
    $items = Db::findAll('PayoutItem', ['payoutId' => $payoutId]);
    $earningIds = array_column($items, 'earningId');
    if ($earningIds) {
        Db::exec(
            'UPDATE `SellerEarning` SET status = ?, updatedAt = ? WHERE id IN (' . in_list($earningIds) . ')',
            array_merge(['PAID', now()], $earningIds),
        );
    }
    Db::insert('LedgerEntry', [
        'account' => 'seller_payout',
        'direction' => 'CREDIT',
        'amountPaise' => $payout['amountPaise'],
        'refType' => 'payout',
        'refId' => $payout['id'],
        'memo' => $reference,
    ]);
    admin_audit($actor['id'], 'payout.paid', 'payout', $payoutId, ['reference' => $reference]);
    return $payout;
}

// ---------------------------------------------------------------- routes

function register_admin_routes(Router $r): void
{
    $r->get('/admin/overview', function (Request $req) {
        admin_user($req);
        return admin_overview($req->query);
    });
    $r->get('/admin/sellers', function (Request $req) {
        admin_user($req);
        return admin_sellers();
    });
    $r->post('/admin/sellers/{id}/approve', function (Request $req) {
        $actor = admin_user($req);
        $input = V::check($req->body, [
            'commissionRateBps' => V::int(0, 5000, true),
            'reason' => V::string(0, 400, true),
        ]);
        return admin_decide($actor, $req->params['id'], 'APPROVED', $input['commissionRateBps'] ?? null, $input['reason'] ?? null);
    });
    $r->post('/admin/sellers/{id}/reject', function (Request $req) {
        $actor = admin_user($req);
        $input = V::check($req->body, ['reason' => V::string(0, 400, true)]);
        return admin_decide($actor, $req->params['id'], 'REJECTED', null, $input['reason'] ?? null);
    });
    $r->post('/admin/sellers/{id}/block', function (Request $req) {
        $actor = admin_user($req);
        return admin_decide($actor, $req->params['id'], 'BLOCKED', null, null);
    });

    $r->get('/admin/customers', function (Request $req) {
        admin_user($req);
        return admin_customers();
    });
    $r->get('/admin/customers/{id}', function (Request $req) {
        admin_user($req);
        return admin_customer($req->params['id']);
    });
    $r->post('/admin/customers/{id}/block', function (Request $req) {
        $actor = admin_user($req);
        $customer = Db::find('Customer', ['id' => $req->params['id']]);
        if (!$customer) fail(404, 'Customer was not found.');
        Db::update('User', ['id' => $customer['userId']], ['status' => 'BLOCKED']);
        admin_audit($actor['id'], 'customer.block', 'customer', $req->params['id']);
        return ['ok' => true];
    });

    $r->get('/admin/products', function (Request $req) {
        admin_user($req);
        return admin_products();
    });
    $r->post('/admin/products', function (Request $req) {
        $actor = admin_user($req);
        return admin_create_product($actor, $req->body);
    });
    $r->post('/admin/products/{id}/delete', function (Request $req) {
        $actor = admin_user($req);
        return admin_remove_product($actor, $req->params['id']);
    });
    $r->post('/admin/products/{id}/moderate', function (Request $req) {
        $actor = admin_user($req);
        $status = $req->body['status'] ?? null;
        if (!in_array($status, ['ACTIVE', 'ARCHIVED', 'PENDING_REVIEW'], true)) fail(400, 'Choose a product status.');
        if (!Db::find('Product', ['id' => $req->params['id']])) fail(404, 'Product was not found.');
        Db::update('Product', ['id' => $req->params['id']], ['status' => $status]);
        admin_audit($actor['id'], 'product.moderate', 'product', $req->params['id'], ['status' => $status]);
        Db::insert('OutboxEvent', ['type' => 'catalog.changed', 'payload' => ['productId' => $req->params['id']]]);
        return Db::find('Product', ['id' => $req->params['id']]);
    });
    // Registered after the two paths above so "/delete" and "/moderate" are not read as an id.
    $r->post('/admin/products/{id}', function (Request $req) {
        $actor = admin_user($req);
        return admin_update_product($actor, $req->params['id'], $req->body);
    });

    $r->get('/admin/inventory', function (Request $req) {
        admin_user($req);
        return admin_inventory();
    });
    $r->post('/admin/inventory/{variantId}/adjust', function (Request $req) {
        $actor = admin_user($req);
        return admin_adjust_stock($actor, $req->params['variantId'], $req->body['delta'] ?? null, (string) ($req->body['reason'] ?? ''));
    });
    $r->get('/admin/inventory/{variantId}/history', function (Request $req) {
        admin_user($req);
        return Db::shapeAll('StockMovement', Db::all(
            'SELECT * FROM `StockMovement` WHERE variantId = ? ORDER BY createdAt DESC LIMIT 30',
            [$req->params['variantId']],
        ));
    });

    $r->get('/admin/orders', function (Request $req) {
        admin_user($req);
        return admin_orders();
    });

    $r->get('/admin/categories', function (Request $req) {
        admin_user($req);
        return admin_categories();
    });
    $r->post('/admin/categories', function (Request $req) {
        $actor = admin_user($req);
        return admin_create_category($actor, $req->body);
    });
    $r->post('/admin/categories/{id}/delete', function (Request $req) {
        $actor = admin_user($req);
        return admin_remove_category($actor, $req->params['id']);
    });
    $r->post('/admin/categories/{id}', function (Request $req) {
        $actor = admin_user($req);
        return admin_update_category($actor, $req->params['id'], $req->body);
    });

    $r->get('/admin/tickets', function (Request $req) {
        admin_user($req);
        return admin_tickets();
    });
    $r->post('/admin/tickets/{id}/close', function (Request $req) {
        $actor = admin_user($req);
        return admin_close_ticket($actor, $req->params['id']);
    });
    $r->get('/admin/delivery-rules', function (Request $req) {
        admin_user($req);
        return Db::findAll('DeliveryRule', [], 'pincode ASC');
    });

    $r->get('/admin/coupons', function (Request $req) {
        admin_user($req);
        return Db::findAll('Coupon', [], 'createdAt DESC');
    });
    $r->post('/admin/coupons', function (Request $req) {
        admin_user($req);
        return admin_create_coupon($req->body);
    });
    $r->post('/admin/coupons/{id}/active', function (Request $req) {
        $actor = admin_user($req);
        return admin_set_coupon_active($actor, $req->params['id'], (bool) ($req->body['active'] ?? false));
    });

    $r->get('/admin/rewards', function (Request $req) {
        admin_user($req);
        return admin_rewards();
    });
    $r->post('/admin/rewards/settings', function (Request $req) {
        $actor = admin_user($req);
        return admin_update_rewards($actor, $req->body);
    });
    $r->get('/admin/buy-later', function (Request $req) {
        admin_user($req);
        return admin_buy_later();
    });
    $r->post('/admin/buy-later/settings', function (Request $req) {
        $actor = admin_user($req);
        return admin_update_buy_later($actor, $req->body);
    });

    $r->get('/admin/payments', function (Request $req) {
        admin_user($req);
        return admin_payments();
    });
    $r->post('/admin/payouts/run', function (Request $req) {
        $actor = admin_user($req);
        admin_require_permission($actor, 'payouts.manage');
        return admin_run_payouts($actor);
    });
    $r->post('/admin/payouts/{id}/paid', function (Request $req) {
        $actor = admin_user($req);
        admin_require_permission($actor, 'payouts.manage');
        $input = V::check($req->body, ['reference' => V::string(2, 80)]);
        return admin_mark_payout_paid($actor, $req->params['id'], $input['reference']);
    });

    $r->get('/admin/announcements', function (Request $req) {
        admin_user($req);
        return admin_read_announcements();
    });
    $r->post('/admin/announcements', function (Request $req) {
        $actor = admin_user($req);
        return admin_save_announcement($actor, $req->body);
    });
    $r->post('/admin/announcements/{id}/delete', function (Request $req) {
        $actor = admin_user($req);
        return admin_delete_announcement($actor, $req->params['id']);
    });

    $r->get('/admin/reviews', function (Request $req) {
        admin_user($req);
        return admin_reviews();
    });
    $r->get('/admin/referrals', function (Request $req) {
        admin_user($req);
        return admin_referrals();
    });
    $r->get('/admin/referral-codes', function (Request $req) {
        admin_user($req);
        return admin_referral_codes();
    });
    $r->get('/admin/roles', function (Request $req) {
        admin_user($req);
        return admin_roles();
    });
    $r->get('/admin/search', function (Request $req) {
        admin_user($req);
        return admin_search((string) ($req->query['q'] ?? ''));
    });
    $r->get('/admin/audit', function (Request $req) {
        admin_user($req);
        return admin_audit_log();
    });

    $r->get('/admin/reports/sales.csv', function (Request $req) {
        admin_user($req);
        header('Content-Type: text/csv; charset=utf-8');
        header('Cache-Control: no-store');
        echo admin_sales_csv();
        exit;
    });
}
