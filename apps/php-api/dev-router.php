<?php
// Local development and CI only: `php -S 127.0.0.1:8080 -t <site dir> apps/php-api/dev-router.php`
// Mimics deploy/php/.htaccess: /api/v1/* goes to the PHP API, everything else is the static site.
// <site dir> is either apps/web/out (API from this repo) or a packaged .php-site/ (API from its api/ folder).

$path = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/');
$docroot = $_SERVER['DOCUMENT_ROOT'];

if (str_starts_with($path, '/api/v1')) {
    $_SERVER['SCRIPT_NAME'] = '/api/index.php';
    require is_file("$docroot/api/index.php") ? "$docroot/api/index.php" : __DIR__ . '/public/index.php';
    return true;
}
if (preg_match('#^/api/#', $path)) {
    http_response_code(404);
    return true;
}

$types = [
    'js' => 'application/javascript', 'css' => 'text/css', 'txt' => 'text/x-component', 'html' => 'text/html',
    'json' => 'application/json', 'svg' => 'image/svg+xml', 'jpg' => 'image/jpeg', 'png' => 'image/png',
    'woff2' => 'font/woff2', 'xml' => 'application/xml', 'ico' => 'image/x-icon',
];
$send = function (string $file) use ($types): bool {
    $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
    if (isset($types[$ext])) header('Content-Type: ' . $types[$ext]);
    readfile($file);
    return true;
};

// The built-in server does not decode %5B etc. when serving files itself, so serve them here.
$file = realpath($docroot . $path);
if ($file && is_file($file)) return $send($file);
if ($file && is_dir($file) && is_file("$file/index.html")) return $send("$file/index.html");

$shells = [
    '#^/(p|c|ref)/[^/]+/index\.txt$#' => fn ($m) => "/{$m[1]}/_/index.txt",
    '#^/account/orders/[^/]+/index\.txt$#' => fn () => '/account/orders/_/index.txt',
    '#^/(p|c|ref)/[^/]+/?$#' => fn ($m) => "/{$m[1]}/_/index.html",
    '#^/account/orders/[^/]+/?$#' => fn () => '/account/orders/_/index.html',
];
foreach ($shells as $pattern => $target) {
    if (preg_match($pattern, $path, $m) && is_file($docroot . $target($m))) return $send($docroot . $target($m));
}

http_response_code(404);
if (is_file("$docroot/404.html")) readfile("$docroot/404.html");
return true;
