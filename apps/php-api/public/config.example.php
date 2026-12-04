<?php
// Copy this file to config.php in the same folder (public_html/api/config.php) and fill it in.
// config.php is never uploaded by CI/CD and never committed, so your passwords stay on the server only.
// It is a PHP file, so the web server runs it instead of showing it.

return [
    // mysql://USER:PASSWORD@HOST:3306/DATABASE  (URL-encode special characters in the password: @ -> %40)
    'DATABASE_URL' => 'mysql://DB_USER:DB_PASSWORD@localhost:3306/DB_NAME',

    // 64 random hex characters each, all different. Generate with: openssl rand -hex 32
    'JWT_ACCESS_SECRET' => '',
    'BANK_ENCRYPTION_KEY' => '',

    // Leave as production on the live site. 'development' shows error details and OTP codes in responses.
    'APP_ENV' => 'production',

    // Optional: phone OTP by SMS (MSG91). Without these, phone login is disabled in production.
    'MSG91_AUTH_KEY' => '',
    'MSG91_TEMPLATE_ID' => '',
    'OTP_TTL_SECONDS' => '300',

    // Optional: Razorpay. Without keys, online orders use the built-in "Simulate payment" flow.
    'RAZORPAY_KEY_ID' => '',
    'RAZORPAY_KEY_SECRET' => '',
    'RAZORPAY_WEBHOOK_SECRET' => '',
];
