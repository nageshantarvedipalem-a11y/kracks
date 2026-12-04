<?php
// Port of apps/api/src/modules/auth.

declare(strict_types=1);

const RESEND_WAIT_SECONDS = 30;

function issue_session(string $userId, ?string $familyId = null): array
{
    $user = Auth::load($userId) ?? fail(401, 'Sign in to continue.');
    $access = Jwt::sign([
        'sub' => $user['id'],
        'roles' => $user['roles'],
        'sellerId' => $user['sellerId'],
        'customerId' => $user['customerId'],
    ], 15 * 60);
    $refresh = random_token(32);
    Db::insert('RefreshToken', [
        'userId' => $user['id'],
        'tokenHash' => hash('sha256', $refresh),
        'familyId' => $familyId ?? random_token(16),
        'expiresAt' => now(30 * 24 * 3600),
    ]);
    return ['user' => $user, 'accessToken' => $access, 'refreshToken' => $refresh];
}

function role_id(string $name): string
{
    return Db::value('SELECT id FROM `Role` WHERE name = ?', [$name]) ?? fail(500, "Role $name is missing. Run the seed.");
}

function create_customer_profile(string $userId, string $referralCode): string
{
    $customer = Db::insert('Customer', ['userId' => $userId]);
    Db::insert('RewardAccount', ['customerId' => $customer['id']]);
    Db::insert('ReferralCode', ['customerId' => $customer['id'], 'code' => $referralCode]);
    return $customer['id'];
}

function finish_login(Request $request, array $session, array $extra = []): array
{
    write_session_cookies($session['accessToken'], $session['refreshToken'], $session['user']['roles']);
    if ($session['user']['customerId']) merge_guest_cart($session['user']['customerId'], $request->cookies['kracs_guest'] ?? null);
    return ['user' => $session['user'], 'accessToken' => $session['accessToken']] + $extra;
}

function sms_provider(): ?array
{
    $key = trim((string) Config::get('MSG91_AUTH_KEY', ''));
    $template = trim((string) Config::get('MSG91_TEMPLATE_ID', ''));
    return $key && $template ? ['key' => $key, 'template' => $template] : null;
}

function otp_ttl_seconds(): int
{
    $requested = (int) Config::get('OTP_TTL_SECONDS', '300');
    return min(600, max(60, $requested ?: 300));
}

function mask_phone(string $phone): string
{
    return '+91 ' . substr($phone, 0, 2) . '••• ••' . substr($phone, -3);
}

function send_sms_otp(array $provider, string $phone, string $code): void
{
    $curl = curl_init('https://control.msg91.com/api/v5/otp');
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_HTTPHEADER => ["authkey: {$provider['key']}", 'content-type: application/json'],
        CURLOPT_POSTFIELDS => json_encode([
            'template_id' => $provider['template'],
            'mobile' => "91$phone",
            'otp' => $code,
            'otp_expiry' => (int) round(otp_ttl_seconds() / 60),
        ]),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
    ]);
    $response = curl_exec($curl);
    $status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    $body = json_decode((string) $response, true);
    if ($status < 200 || $status >= 300 || ($body['type'] ?? '') === 'error') throw new RuntimeException('MSG91 rejected the message.');
}

function register_auth_routes(Router $r): void
{
    $r->post('/auth/register', function (Request $req) {
        $in = V::check($req->body, [
            'name' => V::string(2, 80),
            'email' => V::email(),
            'password' => V::string(8, 72),
            'phone' => V::string(10, 10, true, '/^\d{10}$/'),
            'account' => V::enum(['CUSTOMER', 'SELLER'], 'CUSTOMER'),
            'businessName' => V::string(2, 120, true),
            'referralCode' => V::string(0, 32, true),
        ]);
        $email = strtolower($in['email']);
        $existing = isset($in['phone'])
            ? Db::one('SELECT id FROM `User` WHERE email = ? OR phone = ?', [$email, $in['phone']])
            : Db::one('SELECT id FROM `User` WHERE email = ?', [$email]);
        if ($existing) fail(400, 'An account with this email or phone already exists.');
        if ($in['account'] === 'SELLER' && empty($in['businessName'])) fail(400, 'A business name is required for a seller account.');

        $userId = Db::transaction(function () use ($in, $email) {
            $user = Db::insert('User', [
                'name' => $in['name'],
                'email' => $email,
                'phone' => $in['phone'] ?? null,
                'passwordHash' => password_hash($in['password'], PASSWORD_ARGON2ID, ['memory_cost' => 19456, 'time_cost' => 2, 'threads' => 1]),
            ]);
            Db::insert('UserRole', ['userId' => $user['id'], 'roleId' => role_id($in['account'] === 'SELLER' ? 'SELLER' : 'CUSTOMER')]);
            if ($in['account'] === 'SELLER') Db::insert('UserRole', ['userId' => $user['id'], 'roleId' => role_id('CUSTOMER')]);
            $customerId = create_customer_profile($user['id'], strtoupper(substr(slugify($in['name']), 0, 12)));
            if ($in['account'] === 'SELLER') {
                Db::insert('Seller', ['userId' => $user['id'], 'businessName' => $in['businessName'], 'slug' => slugify($in['businessName'])]);
            }
            if (!empty($in['referralCode'])) {
                $code = Db::find('ReferralCode', ['code' => strtoupper($in['referralCode'])]);
                if ($code && $code['customerId'] === $customerId) {
                    Db::insert('AuditLog', [
                        'actorId' => $user['id'], 'action' => 'referral.self', 'entity' => 'ReferralCode',
                        'entityId' => $code['id'], 'after' => ['code' => $code['code']],
                    ]);
                } elseif ($code) {
                    Db::insert('Referral', ['code' => $code['code'], 'referrerId' => $code['customerId'], 'referredId' => $customerId]);
                }
            }
            return $user['id'];
        });
        http_response_code(201);
        return finish_login($req, issue_session($userId));
    }, true);

    $r->post('/auth/login', function (Request $req) {
        $in = V::check($req->body, ['email' => V::email(), 'password' => V::string(1)]);
        $email = strtolower($in['email']);
        rate_limit("login:{$req->ip}:$email", 8, 600);
        $user = Db::find('User', ['email' => $email]);
        if (!$user || !$user['passwordHash']) fail(401, 'Email or password is incorrect.');
        if ($user['lockedUntil'] && strtotime($user['lockedUntil']) > time()) {
            fail(401, 'This account is locked for a few minutes. Try again shortly.');
        }
        if (!password_verify($in['password'], $user['passwordHash'])) {
            $attempts = $user['failedAttempts'] + 1;
            Db::update('User', ['id' => $user['id']], [
                'failedAttempts' => $attempts,
                'lockedUntil' => $attempts >= 5 ? now(15 * 60) : null,
            ]);
            fail(401, 'Email or password is incorrect.');
        }
        if ($user['status'] === 'BLOCKED') fail(401, 'This account cannot sign in.');
        Db::update('User', ['id' => $user['id']], ['failedAttempts' => 0, 'lockedUntil' => null]);
        http_response_code(201);
        return finish_login($req, issue_session($user['id']));
    }, true);

    $r->post('/auth/otp/request', function (Request $req) {
        $in = V::check($req->body, ['phone' => V::indianMobile()]);
        $phone = $in['phone'];
        rate_limit('otp-ip:' . $req->ip, 8, 600);
        rate_limit("otp-phone:$phone", 5, 600);
        $latest = Db::one('SELECT createdAt FROM `OtpRequest` WHERE identifier = ? ORDER BY createdAt DESC LIMIT 1', [$phone]);
        if ($latest && time() - strtotime($latest['createdAt'] . ' UTC') < RESEND_WAIT_SECONDS) {
            fail(429, 'Please wait before requesting another code.');
        }
        $provider = sms_provider();
        if (!$provider && Config::production()) fail(503, 'Text messages are not set up yet. Please try again later.');
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        Db::transaction(function () use ($phone, $code) {
            Db::delete('OtpRequest', ['identifier' => $phone]);
            Db::insert('OtpRequest', ['identifier' => $phone, 'codeHash' => hash('sha256', $code), 'expiresAt' => now(otp_ttl_seconds())]);
        });
        http_response_code(201);
        if ($provider) {
            try {
                send_sms_otp($provider, $phone, $code);
            } catch (Throwable) {
                Db::delete('OtpRequest', ['identifier' => $phone]);
                fail(503, 'We could not send a text message. Please try again.');
            }
            return ['sent' => true, 'delivery' => 'sms', 'retryAfter' => RESEND_WAIT_SECONDS, 'masked' => mask_phone($phone)];
        }
        return ['sent' => true, 'delivery' => 'development', 'retryAfter' => RESEND_WAIT_SECONDS, 'masked' => mask_phone($phone), 'devCode' => $code];
    }, true);

    $r->post('/auth/otp/verify', function (Request $req) {
        $in = V::check($req->body, [
            'phone' => V::indianMobile(),
            'code' => V::string(6, 6, false, '/^\d{6}$/', 'Enter the 6-digit code.'),
            'name' => V::string(2, 80, true, null, null, true),
        ]);
        $phone = $in['phone'];
        rate_limit("otp-verify:$phone", 10, 600);
        $otp = Db::shape('OtpRequest', Db::one('SELECT * FROM `OtpRequest` WHERE identifier = ? ORDER BY createdAt DESC LIMIT 1', [$phone]));
        if (!$otp) fail(401, 'That code is incorrect. Request a new one.');
        if (strtotime($otp['expiresAt']) <= time()) {
            Db::delete('OtpRequest', ['id' => $otp['id']]);
            fail(401, 'That code has expired. Request a new one.');
        }
        if ($otp['attempts'] >= 5) fail(401, 'Too many incorrect attempts. Request a new code.');
        if (!hash_equals($otp['codeHash'], hash('sha256', $in['code']))) {
            Db::exec('UPDATE `OtpRequest` SET attempts = attempts + 1 WHERE id = ?', [$otp['id']]);
            fail(401, 'That code is incorrect.');
        }
        if (Db::delete('OtpRequest', ['id' => $otp['id'], 'codeHash' => $otp['codeHash']]) !== 1) {
            fail(401, 'That code is incorrect. Request a new one.');
        }
        $user = Db::find('User', ['phone' => $phone]);
        $isNew = false;
        if (!$user) {
            $preferred = 'KR' . substr($phone, -6);
            $taken = Db::find('ReferralCode', ['code' => $preferred]);
            $referral = $taken ? 'KR' . substr($phone, -4) . random_int(10, 98) : $preferred;
            $name = trim($in['name'] ?? '') ?: 'Shopper ' . substr($phone, -4);
            $isNew = true;
            $user = Db::transaction(function () use ($name, $phone, $referral) {
                $user = Db::insert('User', ['name' => $name, 'phone' => $phone]);
                Db::insert('UserRole', ['userId' => $user['id'], 'roleId' => role_id('CUSTOMER')]);
                create_customer_profile($user['id'], $referral);
                return Db::find('User', ['id' => $user['id']]);
            });
        }
        if ($user['status'] === 'BLOCKED') fail(401, 'This account cannot sign in.');
        http_response_code(201);
        return finish_login($req, issue_session($user['id']), ['isNew' => $isNew]);
    }, true);

    $r->post('/auth/refresh', function (Request $req) {
        $token = $req->cookies['kracs_refresh'] ?? $req->input('refreshToken');
        if (!$token) fail(401, 'Sign in to continue.');
        $row = Db::find('RefreshToken', ['tokenHash' => hash('sha256', (string) $token)]);
        if (!$row) fail(401, 'Sign in to continue.');
        if ($row['revokedAt'] || strtotime($row['expiresAt']) < time()) {
            Db::exec('UPDATE `RefreshToken` SET revokedAt = ? WHERE familyId = ? AND revokedAt IS NULL', [now(), $row['familyId']]);
            fail(401, 'Your session ended. Sign in again.');
        }
        Db::update('RefreshToken', ['id' => $row['id']], ['revokedAt' => now()]);
        $session = issue_session($row['userId'], $row['familyId']);
        write_session_cookies($session['accessToken'], $session['refreshToken'], $session['user']['roles']);
        http_response_code(201);
        return ['user' => $session['user'], 'accessToken' => $session['accessToken']];
    }, true);

    $r->post('/auth/logout', function (Request $req) {
        $token = $req->cookies['kracs_refresh'] ?? $req->input('refreshToken');
        if ($token) {
            $row = Db::find('RefreshToken', ['tokenHash' => hash('sha256', (string) $token)]);
            if ($row) Db::exec('UPDATE `RefreshToken` SET revokedAt = ? WHERE familyId = ? AND revokedAt IS NULL', [now(), $row['familyId']]);
        }
        clear_session_cookies();
        http_response_code(201);
        return ['ok' => true];
    }, true);

    $r->get('/auth/me', fn (Request $req) => ['user' => $req->user]);
}
