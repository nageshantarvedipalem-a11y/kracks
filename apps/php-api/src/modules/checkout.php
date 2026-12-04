<?php
// Port of apps/api/src/modules/checkout, payments (mock capture) and the customer side of orders.

declare(strict_types=1);

function razorpay_live(): bool
{
    return (bool) (Config::get('RAZORPAY_KEY_ID') && Config::get('RAZORPAY_KEY_SECRET'));
}

function checkout_input(Request $req): array
{
    return V::check($req->body, [
        'addressId' => V::string(0, 100, true),
        'address' => V::address(),
        'paymentMethod' => V::enum(['ONLINE', 'COD']),
        'rewardPoints' => V::int(0, PHP_INT_MAX, true),
        'note' => V::string(0, 240, true),
    ]);
}

function resolve_address(string $customerId, array $in): array
{
    if (!empty($in['addressId'])) {
        return Db::find('Address', ['id' => $in['addressId'], 'customerId' => $customerId]) ?? fail(400, 'Choose a saved address.');
    }
    $a = $in['address'] ?? fail(400, 'Add a delivery address.');
    if (!empty($a['isDefault'])) Db::update('Address', ['customerId' => $customerId], ['isDefault' => false]);
    return Db::insert('Address', [
        'customerId' => $customerId,
        'label' => ($a['label'] ?? '') ?: 'Home',
        'line1' => $a['line1'],
        'line2' => $a['line2'] ?? null,
        'city' => $a['city'],
        'state' => $a['state'],
        'pincode' => $a['pincode'],
        'phone' => $a['phone'],
        'isDefault' => $a['isDefault'] ?? true,
    ]);
}

function prepare_checkout(array $user, array $in): array
{
    if (!$user['customerId']) fail(400, 'A customer profile is required to check out.');
    $cart = load_cart(['customerId' => $user['customerId']]);
    if (!$cart || !array_filter($cart['items'], fn ($i) => !(int) $i['savedForLater'])) fail(400, 'Your cart is empty.');
    $address = resolve_address($user['customerId'], $in);
    $rule = delivery_rule_for($address['pincode']);
    $settings = load_settings();
    $balance = (int) (Db::value('SELECT balance FROM `RewardAccount` WHERE customerId = ?', [$user['customerId']]) ?? 0);
    $pointsUsed = $settings['rewardsEnabled'] > 0 ? min($in['rewardPoints'] ?? 0, $balance) : 0;
    $priced = price_loaded_cart($cart, $pointsUsed, $rule, $settings);
    return [
        'cart' => $cart,
        'address' => $address,
        'settings' => $settings,
        'priced' => $priced,
        'pointsUsed' => $pointsUsed,
        'rewardBalance' => $balance,
        'serviceable' => (bool) ($rule['serviceable'] ?? false),
        'codAllowed' => (bool) ($rule['codAllowed'] ?? false),
        'message' => !empty($rule['serviceable']) ? null : 'We do not deliver to this pincode yet.',
    ];
}

function place_order(array $user, array $in): array
{
    $prepared = prepare_checkout($user, $in);
    if (!$prepared['serviceable']) fail(400, $prepared['message'] ?: 'We do not deliver to this pincode yet.');
    $cod = $in['paymentMethod'] === 'COD';
    if ($cod && !$prepared['codAllowed']) fail(400, 'Cash on delivery is not available for this pincode.');
    $priced = $prepared['priced'];
    if (!$priced['payableLines']) fail(400, 'Your cart has no items that can be checked out.');
    if ($priced['couponMessage'] && $prepared['cart']['couponCode']) fail(400, $priced['couponMessage']);
    if (!$cod && razorpay_live()) fail(400, 'Online payment is not available on this server yet. Choose cash on delivery.');
    $points = $prepared['pointsUsed'];

    $order = Db::transaction(function () use ($user, $in, $prepared, $priced, $cod, $points) {
        foreach ($priced['payableLines'] as $line) {
            $updated = $cod
                ? Db::exec('UPDATE `Inventory` SET onHand = onHand - ?, updatedAt = NOW(3) WHERE variantId = ? AND (onHand - reserved) >= ?', [$line['quantity'], $line['variantId'], $line['quantity']])
                : Db::exec('UPDATE `Inventory` SET reserved = reserved + ?, updatedAt = NOW(3) WHERE variantId = ? AND (onHand - reserved) >= ?', [$line['quantity'], $line['variantId'], $line['quantity']]);
            if ($updated !== 1) fail(409, "{$line['title']} just sold out. Your cart was not charged.");
            Db::insert('StockMovement', [
                'variantId' => $line['variantId'],
                'type' => $cod ? 'SALE' : 'RESERVE',
                'onHandDelta' => $cod ? -$line['quantity'] : 0,
                'reservedDelta' => $cod ? 0 : $line['quantity'],
                'reason' => $cod ? 'COD order' : 'Checkout reservation',
                'actorId' => $user['id'],
            ]);
        }
        if ($points > 0) {
            $redeemed = Db::exec('UPDATE `RewardAccount` SET balance = balance - ? WHERE customerId = ? AND balance >= ?', [$points, $user['customerId'], $points]);
            if ($redeemed !== 1) fail(400, 'Not enough reward points.');
        }

        $order = Db::insert('Order', [
            'number' => 'KR' . base36_upper(ms_now()),
            'customerId' => $user['customerId'],
            'status' => $cod ? 'CONFIRMED' : 'PENDING_PAYMENT',
            'paymentMethod' => $in['paymentMethod'],
            'addressSnapshot' => $prepared['address'],
            'subtotalPaise' => $priced['subtotalPaise'],
            'discountPaise' => $priced['discountPaise'],
            'deliveryPaise' => $priced['deliveryPaise'],
            'taxPaise' => $priced['taxPaise'],
            'rewardPaise' => $priced['rewardPaise'],
            'grandTotalPaise' => $priced['grandTotalPaise'],
            'couponCode' => $priced['discountPaise'] > 0 ? $prepared['cart']['couponCode'] : null,
            'note' => $in['note'] ?? null,
        ]);

        $bySeller = [];
        foreach ($priced['payableLines'] as $line) $bySeller[$line['sellerId']][] = $line;
        $sellerOrders = [];
        foreach ($bySeller as $sellerId => $lines) {
            $delivery = 0;
            foreach ($priced['groups'] as $group) if ($group['sellerId'] === $sellerId) $delivery = $group['deliveryPaise'];
            $sellerOrder = Db::insert('SellerOrder', [
                'orderId' => $order['id'],
                'sellerId' => $sellerId,
                'status' => $cod ? 'PLACED' : 'PENDING_PAYMENT',
                'subtotalPaise' => array_sum(array_column($lines, 'lineTotalPaise')),
                'deliveryPaise' => $delivery,
            ]);
            foreach ($lines as $line) {
                Db::insert('OrderItem', [
                    'sellerOrderId' => $sellerOrder['id'],
                    'variantId' => $line['variantId'],
                    'title' => $line['title'],
                    'sku' => $line['sku'],
                    'variantLabel' => $line['variantLabel'],
                    'quantity' => $line['quantity'],
                    'unitPricePaise' => $line['unitPricePaise'],
                    'mrpPaise' => $line['mrpPaise'],
                    'discountPaise' => $line['discountPaise'],
                    'taxPaise' => $line['taxPaise'],
                    'commissionRateBps' => $line['commissionRateBps'],
                    'commissionAmountPaise' => $line['commissionPaise'],
                ]);
            }
            $sellerOrders[] = $sellerOrder;
        }
        $payment = Db::insert('Payment', [
            'orderId' => $order['id'],
            'method' => $in['paymentMethod'],
            'status' => $cod ? 'PENDING_COD' : 'CREATED',
            'amountPaise' => $priced['grandTotalPaise'],
            'gateway' => 'RAZORPAY',
        ]);

        if ($points > 0) {
            $accountId = Db::value('SELECT id FROM `RewardAccount` WHERE customerId = ?', [$user['customerId']]);
            Db::insert('RewardTransaction', ['accountId' => $accountId, 'type' => 'REDEEM', 'points' => -$points, 'orderId' => $order['id'], 'memo' => 'Redeemed at checkout']);
        }
        if ($order['couponCode']) {
            $couponId = Db::value('SELECT id FROM `Coupon` WHERE code = ?', [$order['couponCode']]);
            Db::insert('CouponRedemption', ['couponId' => $couponId, 'orderId' => $order['id'], 'customerId' => $user['customerId'], 'amountPaise' => $order['discountPaise']]);
        }
        if (!$cod) {
            $expires = now($prepared['settings']['reservationMinutes'] * 60);
            foreach ($priced['payableLines'] as $line) {
                Db::insert('StockReservation', ['orderId' => $order['id'], 'variantId' => $line['variantId'], 'quantity' => $line['quantity'], 'expiresAt' => $expires]);
            }
        }
        Db::delete('CartItem', ['id' => array_column($priced['payableLines'], 'cartItemId')]);
        Db::insert('OutboxEvent', ['type' => 'order.created', 'payload' => ['orderId' => $order['id']]]);
        return $order + ['payment' => $payment, 'sellerOrders' => $sellerOrders];
    });

    $gatewayOrderId = null;
    if (!$cod) {
        $gatewayOrderId = 'order_mock_' . $order['id'];
        Db::update('Payment', ['id' => $order['payment']['id']], ['gatewayOrderId' => $gatewayOrderId]);
    }
    notify($user['id'], 'Order received', "Order {$order['number']} is " . ($cod ? 'confirmed' : 'waiting for payment') . '.');
    if ($cod) {
        foreach ($order['sellerOrders'] as $sellerOrder) {
            $sellerUser = Db::value('SELECT userId FROM `Seller` WHERE id = ?', [$sellerOrder['sellerId']]);
            if ($sellerUser) notify($sellerUser, 'New order', "{$order['number']} is ready to accept.");
        }
    }
    return [
        'orderId' => $order['id'],
        'orderNumber' => $order['number'],
        'grandTotalPaise' => $order['grandTotalPaise'],
        'paymentMethod' => $in['paymentMethod'],
        'mock' => !$cod,
        'keyId' => null,
        'gatewayOrderId' => $gatewayOrderId,
    ];
}

function capture_payment(string $gatewayOrderId, string $gatewayPaymentId): array
{
    $payment = Db::find('Payment', ['gatewayOrderId' => $gatewayOrderId]) ?? fail(404, 'Payment was not found.');
    $order = Db::find('Order', ['id' => $payment['orderId']]);
    if (in_array($payment['status'], ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'], true)) {
        return ['ok' => true, 'already' => true, 'orderId' => $order['id'], 'orderNumber' => $order['number']];
    }
    Db::transaction(function () use ($payment, $order, $gatewayPaymentId) {
        $changed = Db::exec(
            "UPDATE `Payment` SET status = 'CAPTURED', gatewayPaymentId = ?, updatedAt = NOW(3) WHERE id = ? AND status IN ('CREATED','AUTHORIZED','FAILED')",
            [$gatewayPaymentId, $payment['id']],
        );
        if ($changed === 0) return;
        Db::update('Order', ['id' => $order['id']], ['status' => 'CONFIRMED']);
        Db::update('SellerOrder', ['orderId' => $order['id'], 'status' => 'PENDING_PAYMENT'], ['status' => 'PLACED']);
        foreach (Db::findAll('StockReservation', ['orderId' => $order['id'], 'status' => 'ACTIVE']) as $reservation) {
            $updated = Db::exec(
                'UPDATE `Inventory` SET onHand = onHand - ?, reserved = reserved - ?, updatedAt = NOW(3)
                 WHERE variantId = ? AND reserved >= ? AND onHand >= ?',
                [$reservation['quantity'], $reservation['quantity'], $reservation['variantId'], $reservation['quantity'], $reservation['quantity']],
            );
            if ($updated !== 1) fail(400, 'Reserved stock could not be confirmed.');
            Db::insert('StockMovement', [
                'variantId' => $reservation['variantId'], 'type' => 'SALE', 'onHandDelta' => -$reservation['quantity'],
                'reservedDelta' => -$reservation['quantity'], 'reason' => 'Payment captured',
            ]);
            Db::update('StockReservation', ['id' => $reservation['id']], ['status' => 'CONSUMED']);
        }
        Db::insert('OrderStatusHistory', ['orderId' => $order['id'], 'fromStatus' => $order['status'], 'toStatus' => 'CONFIRMED', 'reason' => 'Payment captured']);
        Db::insert('LedgerEntry', [
            'account' => 'gateway_clearing', 'direction' => 'DEBIT', 'amountPaise' => $payment['amountPaise'],
            'refType' => 'payment', 'refId' => $payment['id'], 'memo' => 'Customer payment captured',
        ]);
    });
    $customerUser = Db::value('SELECT userId FROM `Customer` WHERE id = ?', [$order['customerId']]);
    if ($customerUser) notify($customerUser, 'Payment confirmed', "Order {$order['number']} is confirmed.");
    foreach (Db::all('SELECT s.userId FROM `SellerOrder` so JOIN `Seller` s ON s.id = so.sellerId WHERE so.orderId = ?', [$order['id']]) as $row) {
        notify($row['userId'], 'New order', "{$order['number']} is ready to accept.");
    }
    return ['ok' => true, 'already' => false, 'orderId' => $order['id'], 'orderNumber' => $order['number']];
}

/** Order with sellerOrders(items(review), shipments, seller), payments and history, like Prisma's orderInclude. */
function order_with_relations(array $order): array
{
    $sellerOrders = Db::findAll('SellerOrder', ['orderId' => $order['id']], 'createdAt ASC, id ASC');
    foreach ($sellerOrders as &$sellerOrder) {
        $items = Db::findAll('OrderItem', ['sellerOrderId' => $sellerOrder['id']], 'id ASC');
        foreach ($items as &$item) $item['review'] = Db::find('Review', ['orderItemId' => $item['id']]);
        unset($item);
        $sellerOrder['items'] = $items;
        $sellerOrder['shipments'] = Db::findAll('Shipment', ['sellerOrderId' => $sellerOrder['id']]);
        $sellerOrder['seller'] = Db::find('Seller', ['id' => $sellerOrder['sellerId']]);
    }
    unset($sellerOrder);
    $order['sellerOrders'] = $sellerOrders;
    $order['payments'] = Db::findAll('Payment', ['orderId' => $order['id']]);
    $order['history'] = Db::findAll('OrderStatusHistory', ['orderId' => $order['id']], 'createdAt ASC');
    return $order;
}

function register_checkout_routes(Router $r): void
{
    $r->post('/checkout/quote', function (Request $req) {
        $p = prepare_checkout($req->user, checkout_input($req));
        http_response_code(201);
        return [
            'serviceable' => $p['serviceable'],
            'codAllowed' => $p['codAllowed'],
            'message' => $p['message'],
            'rewardBalance' => $p['rewardBalance'],
            'address' => $p['address'],
            'cart' => present_cart($p['cart']['id'], $p['cart']['couponCode'], $p['priced']),
        ];
    });

    $r->post('/checkout', function (Request $req) {
        $result = place_order($req->user, checkout_input($req));
        http_response_code(201);
        return $result;
    });

    $r->post('/payments/mock-capture', function (Request $req) {
        if (razorpay_live()) fail(403, 'Mock payment is disabled when Razorpay keys are set.');
        $payment = Db::one(
            'SELECT p.id, p.gatewayOrderId FROM `Payment` p JOIN `Order` o ON o.id = p.orderId WHERE p.orderId = ? AND o.customerId = ? LIMIT 1',
            [(string) $req->input('orderId', ''), $req->user['customerId'] ?? ''],
        );
        if (!$payment || !$payment['gatewayOrderId']) fail(404, 'Payment was not found.');
        http_response_code(201);
        return capture_payment($payment['gatewayOrderId'], 'pay_mock_' . $payment['id']);
    });

    $r->get('/orders', function (Request $req) {
        $orders = Db::findAll('Order', ['customerId' => $req->user['customerId'] ?? ''], 'createdAt DESC');
        return array_map('order_with_relations', $orders);
    });

    $r->get('/orders/{id}', function (Request $req) {
        $order = Db::find('Order', ['id' => $req->params['id'], 'customerId' => $req->user['customerId'] ?? '']);
        if (!$order) fail(404, 'Order was not found.');
        return order_with_relations($order);
    });
}
