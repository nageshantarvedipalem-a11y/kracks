<?php
// Endpoints of the Node API that are not ported to PHP yet. They answer 501 with a clear message
// instead of a bare 404, so the web app shows something sensible. Remove entries as phases land.

declare(strict_types=1);

function register_pending_routes(Router $r): void
{
    $pending = [
        'seller/{a}', 'seller/{a}/{b}', 'seller/{a}/{b}/{c}',
        'admin/{a}', 'admin/{a}/{b}', 'admin/{a}/{b}/{c}',
        'rewards/{a}', 'referrals/{a}', 'marketplace', 'buy-later/{a}',
        'orders/{id}/cancel', 'orders/{id}/returns', 'reviews',
        'support/tickets', 'support/tickets/{id}/messages', 'uploads',
        'payments/verify', 'payments/webhook',
    ];
    $handler = fn () => fail(501, 'This feature is not available yet on this server.');
    foreach ($pending as $path) {
        foreach (['GET', 'POST', 'PATCH', 'DELETE'] as $method) $r->add($method, "/$path", $handler);
    }
}
