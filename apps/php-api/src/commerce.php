<?php
// Pricing and cart helpers. Line-for-line port of apps/api/src/domain/{money,pricing}.ts
// and apps/api/src/commerce/{lines,settings}.ts so totals match the Node API exactly.

declare(strict_types=1);

// ---------------------------------------------------------------- money

function js_round(float $value): int
{
    // JavaScript Math.round: halves round toward +infinity.
    return (int) floor($value + 0.5);
}

function inclusive_tax(int $amountPaise, int $gstBps): int
{
    if ($amountPaise <= 0 || $gstBps <= 0) return 0;
    return js_round(($amountPaise * $gstBps) / (10000 + $gstBps));
}

function commission_on(int $amountPaise, int $rateBps): int
{
    if ($amountPaise <= 0 || $rateBps <= 0) return 0;
    return js_round(($amountPaise * $rateBps) / 10000);
}

/** @param int[] $weights @return int[] */
function allocate_paise(int $total, array $weights): array
{
    if ($total <= 0 || !$weights) return array_map(fn () => 0, $weights);
    $sum = array_sum($weights);
    if ($sum <= 0) return array_map(fn () => 0, $weights);
    $shares = array_map(fn ($w) => (int) floor(($total * $w) / $sum), $weights);
    $leftover = $total - array_sum($shares);
    for ($index = 0; $leftover > 0; $index++, $leftover--) {
        $shares[$index % count($shares)] += 1;
    }
    return $shares;
}

// ---------------------------------------------------------------- pricing

function line_issue(array $line): ?string
{
    if ($line['savedForLater']) return null;
    if ($line['sellerStatus'] !== 'APPROVED') return 'This seller is not selling right now.';
    if ($line['productStatus'] !== 'ACTIVE') return 'This product is not available.';
    if ($line['available'] < $line['quantity']) return 'Only ' . max($line['available'], 0) . ' left in stock.';
    return null;
}

function decorate_line(array $line, int $discountPaise, int $gstBps): array
{
    $lineTotal = $line['unitPricePaise'] * $line['quantity'];
    $net = $lineTotal - $discountPaise;
    return $line + [
        'lineTotalPaise' => $lineTotal,
        'discountPaise' => $discountPaise,
        'taxPaise' => inclusive_tax($net, $gstBps),
        'commissionPaise' => commission_on($net, $line['commissionRateBps']),
        'issue' => line_issue($line),
    ];
}

/**
 * @param array{lines: array, coupon: ?array, rewardPoints: int, pointValuePaise: int, rewardCapBps: int,
 *   gstBps: int, deliveryChargePaise: int, freeDeliveryAbovePaise: int} $o
 */
function price_cart(array $o): array
{
    $now = time();
    $saved = [];
    $decorated = [];
    foreach ($o['lines'] as $line) {
        if ($line['savedForLater']) $saved[] = decorate_line($line, 0, $o['gstBps']);
        else $decorated[] = decorate_line($line, 0, $o['gstBps']);
    }
    // Indexes into $decorated of lines without an issue (PHP arrays are values; keep indexes to mutate).
    $payableIdx = array_keys(array_filter($decorated, fn ($l) => $l['issue'] === null));
    $subtotal = array_sum(array_map(fn ($i) => $decorated[$i]['lineTotalPaise'], $payableIdx));

    $discount = 0;
    $couponMessage = null;
    $coupon = $o['coupon'];
    if ($coupon) {
        $eligibleIdx = array_values(array_filter($payableIdx, function ($i) use ($decorated, $coupon) {
            $line = $decorated[$i];
            if ($coupon['sellerId'] && $line['sellerId'] !== $coupon['sellerId']) return false;
            if ($coupon['categoryId'] && $line['categoryId'] !== $coupon['categoryId']) return false;
            return true;
        }));
        $eligibleTotal = array_sum(array_map(fn ($i) => $decorated[$i]['lineTotalPaise'], $eligibleIdx));
        if (!$coupon['active'] || $now < $coupon['startsAt'] || $now > $coupon['endsAt']) {
            $couponMessage = 'This coupon is not active.';
        } elseif ($coupon['usageLimit'] !== null && $coupon['totalUses'] >= $coupon['usageLimit']) {
            $couponMessage = 'This coupon has reached its usage limit.';
        } elseif ($coupon['userUses'] >= $coupon['perUserLimit']) {
            $couponMessage = 'You have already used this coupon.';
        } elseif ($eligibleTotal < $coupon['minOrderPaise']) {
            $couponMessage = 'The cart is below the coupon minimum.';
        } elseif ($eligibleTotal === 0) {
            $couponMessage = 'This coupon does not apply to these items.';
        } else {
            $discount = $coupon['type'] === 'PERCENT'
                ? js_round(($eligibleTotal * $coupon['value']) / 100)
                : min($coupon['value'], $eligibleTotal);
            if ($coupon['maxDiscountPaise'] !== null) $discount = min($discount, $coupon['maxDiscountPaise']);
            $weights = array_map(
                fn ($i) => in_array($i, $eligibleIdx, true) ? $decorated[$i]['lineTotalPaise'] : 0,
                $payableIdx,
            );
            $shares = allocate_paise($discount, $weights);
            foreach ($payableIdx as $n => $i) {
                $decorated[$i]['discountPaise'] = $shares[$n] ?? 0;
                $net = $decorated[$i]['lineTotalPaise'] - $decorated[$i]['discountPaise'];
                $decorated[$i]['taxPaise'] = inclusive_tax($net, $o['gstBps']);
                $decorated[$i]['commissionPaise'] = commission_on($net, $decorated[$i]['commissionRateBps']);
            }
            $couponMessage = null;
        }
    }

    $afterDiscount = $subtotal - $discount;
    $rewardCap = (int) floor(($afterDiscount * $o['rewardCapBps']) / 10000);
    $rewardRequested = max(0, $o['rewardPoints']) * $o['pointValuePaise'];
    $reward = min($rewardRequested, $rewardCap, $afterDiscount);

    $groups = [];
    foreach ($decorated as $line) {
        $key = $line['sellerId'];
        $groups[$key] ??= ['sellerId' => $key, 'sellerName' => $line['sellerName'], 'items' => [], 'subtotalPaise' => 0, 'deliveryPaise' => 0];
        $groups[$key]['items'][] = $line;
        if (!$line['issue']) $groups[$key]['subtotalPaise'] += $line['lineTotalPaise'];
    }
    foreach ($groups as &$group) {
        $payableInGroup = (bool) array_filter($group['items'], fn ($l) => !$l['issue']);
        $group['deliveryPaise'] = $payableInGroup && $group['subtotalPaise'] < $o['freeDeliveryAbovePaise'] ? $o['deliveryChargePaise'] : 0;
    }
    unset($group);
    $groups = array_values($groups);
    $delivery = array_sum(array_column($groups, 'deliveryPaise'));
    $payable = array_map(fn ($i) => $decorated[$i], $payableIdx);
    $tax = array_sum(array_column($payable, 'taxPaise'));

    return [
        'groups' => $groups,
        'saved' => $saved,
        'subtotalPaise' => $subtotal,
        'discountPaise' => $discount,
        'deliveryPaise' => $delivery,
        'taxPaise' => $tax,
        'rewardPaise' => $reward,
        'grandTotalPaise' => max(0, $afterDiscount - $reward + $delivery),
        'couponMessage' => $coupon ? $couponMessage : null,
        'payableLines' => $payable,
    ];
}

// ---------------------------------------------------------------- settings

function load_settings(): array
{
    $settings = [
        'defaultCommissionBps' => 1000,
        'gstBps' => 500,
        'returnWindowDays' => 7,
        'pointValuePaise' => 10,
        'pointsPerHundredRupees' => 1,
        'rewardCapBps' => 2000,
        'reservationMinutes' => 15,
        'referralPoints' => 100,
        'referralWelcomePoints' => 0,
        'rewardsEnabled' => 1,
        'rewardsExpiryDays' => 0,
    ];
    foreach (Db::findAll('AppSetting') as $row) {
        if (array_key_exists($row['key'], $settings) && (is_int($row['value']) || is_float($row['value']))) {
            $settings[$row['key']] = $row['value'];
        }
    }
    return $settings;
}

function delivery_rule_for(?string $pincode = null): ?array
{
    if ($pincode) {
        $exact = Db::find('DeliveryRule', ['pincode' => $pincode]);
        if ($exact) return $exact;
    }
    return Db::find('DeliveryRule', ['pincode' => '*']);
}

// ---------------------------------------------------------------- cart loading

/** Loads a cart (by customerId or guestToken) with everything pricing needs. */
function load_cart(array $where): ?array
{
    $cart = isset($where['customerId'])
        ? Db::find('Cart', ['customerId' => $where['customerId']])
        : Db::find('Cart', ['guestToken' => $where['guestToken']]);
    if (!$cart) return null;
    $rows = Db::all(
        'SELECT ci.id, ci.quantity, ci.savedForLater, ci.variantId,
                v.sku, v.label, v.pricePaise, v.mrpPaise,
                inv.onHand, inv.reserved,
                p.title, p.slug, p.status AS productStatus, p.categoryId, p.sellerId,
                s.businessName, s.status AS sellerStatus, s.commissionRateBps AS sellerRate,
                c.commissionRateBps AS categoryRate,
                (SELECT pi.url FROM `ProductImage` pi WHERE pi.productId = p.id ORDER BY pi.sort ASC LIMIT 1) AS imageUrl
         FROM `CartItem` ci
         JOIN `ProductVariant` v ON v.id = ci.variantId
         LEFT JOIN `Inventory` inv ON inv.variantId = v.id
         JOIN `Product` p ON p.id = v.productId
         JOIN `Seller` s ON s.id = p.sellerId
         JOIN `Category` c ON c.id = p.categoryId
         WHERE ci.cartId = ?
         ORDER BY ci.id',
        [$cart['id']],
    );
    $cart['items'] = $rows;
    return $cart;
}

function to_price_lines(array $items): array
{
    $settings = load_settings();
    return array_map(function ($item) use ($settings) {
        $rate = $item['sellerRate'] ?? $item['categoryRate'] ?? $settings['defaultCommissionBps'];
        return [
            'cartItemId' => $item['id'],
            'variantId' => $item['variantId'],
            'sellerId' => $item['sellerId'],
            'sellerName' => $item['businessName'],
            'sellerStatus' => $item['sellerStatus'],
            'productStatus' => $item['productStatus'],
            'title' => $item['title'],
            'slug' => $item['slug'],
            'sku' => $item['sku'],
            'variantLabel' => $item['label'],
            'imageUrl' => $item['imageUrl'],
            'quantity' => (int) $item['quantity'],
            'unitPricePaise' => (int) $item['pricePaise'],
            'mrpPaise' => (int) $item['mrpPaise'],
            'available' => (int) ($item['onHand'] ?? 0) - (int) ($item['reserved'] ?? 0),
            'commissionRateBps' => (int) $rate,
            'categoryId' => $item['categoryId'],
            'savedForLater' => (bool) (int) $item['savedForLater'],
        ];
    }, $items);
}

function present_line(array $line): array
{
    return [
        'id' => $line['cartItemId'],
        'variantId' => $line['variantId'],
        'productSlug' => $line['slug'],
        'title' => $line['title'],
        'variantLabel' => $line['variantLabel'],
        'imageUrl' => $line['imageUrl'],
        'quantity' => $line['quantity'],
        'unitPricePaise' => $line['unitPricePaise'],
        'mrpPaise' => $line['mrpPaise'],
        'lineTotalPaise' => $line['lineTotalPaise'],
        'available' => $line['available'],
        'savedForLater' => $line['savedForLater'],
        'issue' => $line['issue'],
    ];
}

function present_cart(?string $cartId, ?string $couponCode, array $priced): array
{
    return [
        'id' => $cartId,
        'couponCode' => $couponCode,
        'couponMessage' => $priced['couponMessage'],
        'subtotalPaise' => $priced['subtotalPaise'],
        'discountPaise' => $priced['discountPaise'],
        'deliveryPaise' => $priced['deliveryPaise'],
        'taxPaise' => $priced['taxPaise'],
        'rewardPaise' => $priced['rewardPaise'],
        'grandTotalPaise' => $priced['grandTotalPaise'],
        'saved' => array_map('present_line', $priced['saved']),
        'groups' => array_map(fn ($g) => [
            'sellerId' => $g['sellerId'],
            'sellerName' => $g['sellerName'],
            'subtotalPaise' => $g['subtotalPaise'],
            'deliveryPaise' => $g['deliveryPaise'],
            'items' => array_map('present_line', $g['items']),
        ], $priced['groups']),
    ];
}

function coupon_rule(string $code, ?string $customerId): array
{
    $coupon = Db::find('Coupon', ['code' => strtoupper($code)]);
    if (!$coupon) {
        return [
            'code' => $code, 'type' => 'FLAT', 'value' => 0, 'minOrderPaise' => 0, 'maxDiscountPaise' => null,
            'sellerId' => null, 'categoryId' => null, 'active' => false, 'startsAt' => 0, 'endsAt' => 0,
            'usageLimit' => 0, 'perUserLimit' => 0, 'totalUses' => 1, 'userUses' => 1,
        ];
    }
    $coupon['startsAt'] = strtotime($coupon['startsAt']);
    $coupon['endsAt'] = strtotime($coupon['endsAt']);
    $coupon['totalUses'] = (int) Db::value('SELECT COUNT(*) FROM `CouponRedemption` WHERE couponId = ?', [$coupon['id']]);
    $coupon['userUses'] = $customerId
        ? (int) Db::value('SELECT COUNT(*) FROM `CouponRedemption` WHERE couponId = ? AND customerId = ?', [$coupon['id'], $customerId])
        : 0;
    return $coupon;
}

function price_loaded_cart(array $cart, int $rewardPoints, ?array $rule = null, ?array $settings = null): array
{
    $settings ??= load_settings();
    $rule ??= delivery_rule_for();
    $coupon = $cart['couponCode'] ? coupon_rule($cart['couponCode'], $cart['customerId']) : null;
    return price_cart([
        'lines' => to_price_lines($cart['items']),
        'coupon' => $coupon,
        'rewardPoints' => $rewardPoints,
        'pointValuePaise' => $settings['pointValuePaise'],
        'rewardCapBps' => $settings['rewardCapBps'],
        'gstBps' => $settings['gstBps'],
        'deliveryChargePaise' => $rule['chargePaise'] ?? 4900,
        'freeDeliveryAbovePaise' => $rule['freeAbovePaise'] ?? 49900,
    ]);
}

function empty_cart_view(): array
{
    return present_cart(null, null, price_cart([
        'lines' => [], 'coupon' => null, 'rewardPoints' => 0, 'pointValuePaise' => 10, 'rewardCapBps' => 2000,
        'gstBps' => 500, 'deliveryChargePaise' => 0, 'freeDeliveryAbovePaise' => 0,
    ]));
}

// ---------------------------------------------------------------- notifications

function notify(string $userId, string $title, string $body): void
{
    Db::insert('Notification', ['userId' => $userId, 'channel' => 'IN_APP', 'title' => $title, 'body' => $body]);
}
