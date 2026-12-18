<?php
// Port of the account, address, wishlist and notification parts of apps/api/src/modules/storefront.

declare(strict_types=1);

function register_account_routes(Router $r): void
{
    $r->get('/account', function (Request $req) {
        $user = $req->user;
        $customer = Db::find('Customer', ['id' => $user['customerId'] ?? '']);
        if ($customer) {
            $customer['addresses'] = Db::findAll('Address', ['customerId' => $customer['id']]);
            $customer['rewards'] = Db::find('RewardAccount', ['customerId' => $customer['id']]);
            $customer['referral'] = Db::find('ReferralCode', ['customerId' => $customer['id']]);
        }
        return [
            'user' => [
                'id' => $user['id'], 'name' => $user['name'], 'email' => $user['email'], 'phone' => $user['phone'],
                'roles' => $user['roles'], 'language' => $user['language'],
            ],
            'customer' => $customer,
        ];
    });

    $r->patch('/account', function (Request $req) {
        $language = $req->input('language') === 'hi' ? 'hi' : 'en';
        if ($req->user['customerId']) Db::update('Customer', ['id' => $req->user['customerId']], ['language' => $language]);
        return ['language' => $language];
    });

    $r->post('/account/addresses', function (Request $req) {
        $in = V::check(['a' => $req->body], ['a' => V::address(false)])['a'];
        $customerId = $req->user['customerId'] ?? fail(404, 'Customer profile was not found.');
        if (!empty($in['isDefault'])) Db::update('Address', ['customerId' => $customerId], ['isDefault' => false]);
        http_response_code(201);
        return Db::insert('Address', [
            'customerId' => $customerId,
            'label' => ($in['label'] ?? '') ?: 'Home',
            'line1' => $in['line1'],
            'line2' => $in['line2'] ?? null,
            'city' => $in['city'],
            'state' => $in['state'],
            'pincode' => $in['pincode'],
            'phone' => $in['phone'],
            'isDefault' => $in['isDefault'] ?? false,
        ]);
    });

    $r->patch('/account/addresses/{id}', function (Request $req) {
        $in = V::check($req->body, [
            'label' => V::string(0, 40, true),
            'line1' => V::string(3, 160, true),
            'line2' => V::string(0, 160, true),
            'city' => V::string(2, 80, true),
            'state' => V::string(2, 80, true),
            'pincode' => V::string(6, 6, true, '/^\d{6}$/'),
            'phone' => V::string(10, 10, true, '/^\d{10}$/'),
            'isDefault' => V::bool(),
        ]);
        $customerId = $req->user['customerId'] ?? fail(404, 'Customer profile was not found.');
        $address = Db::find('Address', ['id' => $req->params['id'], 'customerId' => $customerId]) ?? fail(404, 'Address was not found.');
        if (!empty($in['isDefault'])) Db::update('Address', ['customerId' => $customerId], ['isDefault' => false]);
        if ($in) Db::update('Address', ['id' => $address['id']], $in);
        return Db::find('Address', ['id' => $address['id']]);
    });

    $r->delete('/account/addresses/{id}', function (Request $req) {
        $address = Db::find('Address', ['id' => $req->params['id'], 'customerId' => $req->user['customerId'] ?? '']) ?? fail(404, 'Address was not found.');
        Db::delete('Address', ['id' => $address['id']]);
        return ['ok' => true];
    });

    $r->get('/wishlist', function (Request $req) {
        $rows = Db::all(
            'SELECT wi.variantId, p.title, p.slug, v.label, v.pricePaise, v.mrpPaise, s.businessName,
                    c.slug AS categorySlug, b.name AS brandName, inv.onHand, inv.reserved,
                    (SELECT pi.url FROM `ProductImage` pi WHERE pi.productId = p.id ORDER BY pi.sort ASC LIMIT 1) AS imageUrl
             FROM `Wishlist` w JOIN `WishlistItem` wi ON wi.wishlistId = w.id
             JOIN `ProductVariant` v ON v.id = wi.variantId JOIN `Product` p ON p.id = v.productId
             JOIN `Seller` s ON s.id = p.sellerId
             JOIN `Category` c ON c.id = p.categoryId
             LEFT JOIN `Brand` b ON b.id = p.brandId
             LEFT JOIN `Inventory` inv ON inv.variantId = v.id
             WHERE w.customerId = ?',
            [$req->user['customerId'] ?? ''],
        );
        return array_map(fn ($row) => [
            'variantId' => $row['variantId'],
            'title' => $row['title'],
            'slug' => $row['slug'],
            'label' => $row['label'],
            'pricePaise' => (int) $row['pricePaise'],
            'mrpPaise' => (int) $row['mrpPaise'],
            'imageUrl' => $row['imageUrl'],
            'sellerName' => $row['businessName'],
            'categorySlug' => $row['categorySlug'],
            'brand' => $row['brandName'],
            'available' => (int) ($row['onHand'] ?? 0) - (int) ($row['reserved'] ?? 0),
        ], $rows);
    });

    $r->post('/wishlist', function (Request $req) {
        $in = V::check($req->body, ['variantId' => V::string(1)]);
        $customerId = $req->user['customerId'] ?? fail(404, 'Sign in to save items.');
        $wishlist = Db::find('Wishlist', ['customerId' => $customerId]) ?? Db::insert('Wishlist', ['customerId' => $customerId]);
        $existing = Db::find('WishlistItem', ['wishlistId' => $wishlist['id'], 'variantId' => $in['variantId']]);
        http_response_code(201);
        if ($existing) {
            Db::delete('WishlistItem', ['id' => $existing['id']]);
            return ['saved' => false];
        }
        Db::insert('WishlistItem', ['wishlistId' => $wishlist['id'], 'variantId' => $in['variantId']]);
        return ['saved' => true];
    });

    $r->get('/notifications', fn (Request $req) => Db::shapeAll('Notification', Db::all(
        'SELECT * FROM `Notification` WHERE userId = ? ORDER BY createdAt DESC LIMIT 30',
        [$req->user['id']],
    )));

    $r->post('/notifications/{id}/read', function (Request $req) {
        Db::exec('UPDATE `Notification` SET readAt = ? WHERE id = ? AND userId = ?', [now(), $req->params['id'], $req->user['id']]);
        http_response_code(201);
        return ['ok' => true];
    });
}
