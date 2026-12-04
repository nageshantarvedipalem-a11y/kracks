<?php
// Port of apps/api/src/modules/cart.

declare(strict_types=1);

function cart_owner(Request $req): array
{
    return ['customerId' => $req->user['customerId'] ?? null, 'guestToken' => $req->cookies['kracs_guest'] ?? null];
}

function find_cart(array $owner): ?array
{
    if ($owner['customerId']) return load_cart(['customerId' => $owner['customerId']]);
    if ($owner['guestToken']) return load_cart(['guestToken' => $owner['guestToken']]);
    return null;
}

function cart_view(array $owner, int $rewardPoints = 0): array
{
    $cart = find_cart($owner);
    if (!$cart) return empty_cart_view();
    return present_cart($cart['id'], $cart['couponCode'], price_loaded_cart($cart, $rewardPoints));
}

function ensure_cart(array $owner): array
{
    if ($owner['customerId']) {
        return Db::find('Cart', ['customerId' => $owner['customerId']]) ?? Db::insert('Cart', ['customerId' => $owner['customerId']]);
    }
    $token = $owner['guestToken'] ?: random_token(16);
    return Db::find('Cart', ['guestToken' => $token]) ?? Db::insert('Cart', ['guestToken' => $token]);
}

function cart_item_of(array $owner, string $itemId): array
{
    $cart = find_cart($owner);
    foreach ($cart['items'] ?? [] as $item) {
        if ($item['id'] === $itemId) return $item;
    }
    fail(404, 'That cart item was not found.');
}

function merge_guest_cart(string $customerId, ?string $guestToken): void
{
    if (!$guestToken) return;
    $guest = Db::find('Cart', ['guestToken' => $guestToken]);
    if (!$guest) return;
    Db::transaction(function () use ($customerId, $guest) {
        $cart = Db::find('Cart', ['customerId' => $customerId])
            ?? Db::insert('Cart', ['customerId' => $customerId, 'couponCode' => $guest['couponCode']]);
        foreach (Db::findAll('CartItem', ['cartId' => $guest['id']]) as $item) {
            $existing = Db::find('CartItem', ['cartId' => $cart['id'], 'variantId' => $item['variantId']]);
            if ($existing) {
                Db::exec('UPDATE `CartItem` SET quantity = quantity + ?, savedForLater = ? WHERE id = ?', [$item['quantity'], $item['savedForLater'], $existing['id']]);
            } else {
                Db::insert('CartItem', ['cartId' => $cart['id'], 'variantId' => $item['variantId'], 'quantity' => $item['quantity'], 'savedForLater' => $item['savedForLater']]);
            }
        }
        Db::delete('CartItem', ['cartId' => $guest['id']]);
        Db::delete('Cart', ['id' => $guest['id']]);
    });
}

function register_cart_routes(Router $r): void
{
    $r->get('/cart', fn (Request $req) => cart_view(cart_owner($req)));

    $r->post('/cart/items', function (Request $req) {
        $in = V::check($req->body, ['variantId' => V::string(1), 'quantity' => V::int(1, 10)]);
        $variant = Db::one(
            'SELECT v.id, p.status, p.deletedAt, s.status AS sellerStatus, inv.onHand, inv.reserved
             FROM `ProductVariant` v JOIN `Product` p ON p.id = v.productId JOIN `Seller` s ON s.id = p.sellerId
             LEFT JOIN `Inventory` inv ON inv.variantId = v.id WHERE v.id = ?',
            [$in['variantId']],
        );
        if (!$variant || $variant['status'] === 'ARCHIVED' || $variant['deletedAt']) fail(404, 'That product is no longer available.');
        if ($variant['sellerStatus'] !== 'APPROVED' || $variant['status'] !== 'ACTIVE') fail(400, 'That product cannot be added right now.');
        $available = (int) ($variant['onHand'] ?? 0) - (int) ($variant['reserved'] ?? 0);
        if ($available < 1) fail(400, 'That item is out of stock.');
        $owner = cart_owner($req);
        $cart = ensure_cart($owner);
        $existing = Db::find('CartItem', ['cartId' => $cart['id'], 'variantId' => $in['variantId']]);
        $next = min(10, ($existing['quantity'] ?? 0) + $in['quantity']);
        if ($next > $available) fail(400, "Only $available left in stock.");
        if ($existing) Db::update('CartItem', ['id' => $existing['id']], ['quantity' => $next, 'savedForLater' => false]);
        else Db::insert('CartItem', ['cartId' => $cart['id'], 'variantId' => $in['variantId'], 'quantity' => $next, 'savedForLater' => false]);
        if (!$owner['customerId'] && $cart['guestToken']) {
            write_guest_cookie($cart['guestToken']);
            $owner['guestToken'] = $cart['guestToken'];
        }
        http_response_code(201);
        return cart_view($owner);
    });

    $r->patch('/cart/items/{id}', function (Request $req) {
        $in = V::check($req->body, ['quantity' => V::int(1, 10)]);
        $owner = cart_owner($req);
        $item = cart_item_of($owner, $req->params['id']);
        $available = (int) ($item['onHand'] ?? 0) - (int) ($item['reserved'] ?? 0);
        if ($in['quantity'] > $available) fail(400, "Only $available left in stock.");
        Db::update('CartItem', ['id' => $item['id']], ['quantity' => $in['quantity']]);
        return cart_view($owner);
    });

    $r->delete('/cart/items/{id}', function (Request $req) {
        $owner = cart_owner($req);
        $item = cart_item_of($owner, $req->params['id']);
        Db::delete('CartItem', ['id' => $item['id']]);
        return cart_view($owner);
    });

    foreach (['save' => true, 'restore' => false] as $action => $saved) {
        $r->post("/cart/items/{id}/$action", function (Request $req) use ($saved) {
            $owner = cart_owner($req);
            $item = cart_item_of($owner, $req->params['id']);
            Db::update('CartItem', ['id' => $item['id']], ['savedForLater' => $saved]);
            http_response_code(201);
            return cart_view($owner);
        });
    }

    $r->post('/cart/coupon', function (Request $req) {
        $in = V::check($req->body, ['code' => V::string(2, 40)]);
        $owner = cart_owner($req);
        $cart = ensure_cart($owner);
        Db::update('Cart', ['id' => $cart['id']], ['couponCode' => strtoupper($in['code'])]);
        if (!$owner['customerId'] && $cart['guestToken']) {
            write_guest_cookie($cart['guestToken']);
            $owner['guestToken'] = $cart['guestToken'];
        }
        http_response_code(201);
        return cart_view($owner);
    });

    $r->delete('/cart/coupon', function (Request $req) {
        $owner = cart_owner($req);
        $cart = find_cart($owner);
        if ($cart) Db::update('Cart', ['id' => $cart['id']], ['couponCode' => null]);
        return cart_view($owner);
    });
}
