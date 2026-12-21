<?php
// Front controller for the KRACS PHP API. Every /api/v1/* request is rewritten here by .htaccess.

declare(strict_types=1);

$root = is_dir(__DIR__ . '/src') ? __DIR__ : dirname(__DIR__);
require $root . '/src/core.php';
require $root . '/src/commerce.php';
require $root . '/src/migrate.php';
foreach (glob($root . '/src/modules/*.php') as $module) require $module;

Config::load(__DIR__ . '/config.php');
ini_set('display_errors', Config::production() ? '0' : '1');

// Same-origin in production; allow the configured web origin (local dev on another port).
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowed = array_filter(array_map('trim', explode(',', (string) Config::get('WEB_ORIGIN', ''))));
if ($origin && in_array($origin, $allowed, true)) {
    header("Access-Control-Allow-Origin: $origin");
    header('Access-Control-Allow-Credentials: true');
    header('Vary: Origin');
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        header('Access-Control-Allow-Methods: GET, POST, PATCH, PUT, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: content-type, authorization');
        http_response_code(204);
        exit;
    }
}
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');

$request = Request::capture();
try {
    $router = new Router();
    $router->get('/health', fn () => ['ok' => true, 'php' => PHP_VERSION, 'db' => (int) Db::value('SELECT 1') === 1], true);
    register_auth_routes($router);
    register_catalog_routes($router);
    register_cart_routes($router);
    register_checkout_routes($router);
    register_account_routes($router);
    register_admin_routes($router);
    register_pending_routes($router);
    Db::connect();
    $migrations = is_dir($root . '/migrations') ? $root . '/migrations' : dirname($root) . '/api/prisma/migrations';
    Migrator::ensure($migrations, __DIR__ . '/.migrated', $root . '/demo.sql');
    $result = $router->dispatch($request);
    json_response($result, http_response_code() ?: 200);
} catch (HttpError $error) {
    json_response(['error' => ['message' => $error->getMessage(), 'status' => $error->status]], $error->status);
} catch (Throwable $error) {
    error_log('[kracs] ' . $error);
    $message = Config::production() ? 'Something went wrong. Please try again.' : $error->getMessage();
    json_response(['error' => ['message' => $message, 'status' => 500]], 500);
}
