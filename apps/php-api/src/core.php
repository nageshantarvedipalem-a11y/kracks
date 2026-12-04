<?php
// KRACS PHP API core: config, database, HTTP, routing, auth primitives.
// Plain PHP 8.1+, no Composer dependencies, so it can be deployed by copying files over FTP.

declare(strict_types=1);

date_default_timezone_set('UTC');

final class HttpError extends Exception
{
    public function __construct(public readonly int $status, string $message)
    {
        parent::__construct($message);
    }
}

function fail(int $status, string $message): never
{
    throw new HttpError($status, $message);
}

// ---------------------------------------------------------------- config

final class Config
{
    private static array $values = [];

    public static function load(string $file): void
    {
        $values = is_file($file) ? (require $file) : [];
        self::$values = is_array($values) ? $values : [];
    }

    public static function get(string $key, ?string $default = null): ?string
    {
        $value = self::$values[$key] ?? getenv($key);
        if ($value === false || $value === null || $value === '') return $default;
        return (string) $value;
    }

    public static function production(): bool
    {
        return (self::get('APP_ENV') ?? self::get('NODE_ENV') ?? 'production') === 'production';
    }
}

// ---------------------------------------------------------------- database

final class Db
{
    public static PDO $pdo;
    /** @var array<string, array{columns: array<string,string>, cuid: string[], updatedAt: string[]}> */
    public static array $schema = [];

    public static function connect(): void
    {
        $url = Config::get('DATABASE_URL');
        if (!$url) fail(500, 'The database is not configured.');
        $parts = parse_url($url);
        if (!$parts || ($parts['scheme'] ?? '') !== 'mysql') fail(500, 'DATABASE_URL must be a mysql:// URL.');
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            $parts['host'] ?? 'localhost',
            $parts['port'] ?? 3306,
            ltrim($parts['path'] ?? '', '/'),
        );
        self::$pdo = new PDO($dsn, urldecode($parts['user'] ?? ''), urldecode($parts['pass'] ?? ''), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            (class_exists('Pdo\Mysql') ? constant('Pdo\Mysql::ATTR_FOUND_ROWS') : constant('PDO::MYSQL_ATTR_FOUND_ROWS')) => true,
        ]);
        self::$pdo->exec("SET time_zone = '+00:00'");
        self::$schema = require __DIR__ . '/schema.php';
    }

    public static function all(string $sql, array $params = []): array
    {
        $statement = self::$pdo->prepare($sql);
        $statement->execute(self::bind($params));
        return $statement->fetchAll();
    }

    public static function one(string $sql, array $params = []): ?array
    {
        $statement = self::$pdo->prepare($sql);
        $statement->execute(self::bind($params));
        $row = $statement->fetch();
        return $row === false ? null : $row;
    }

    public static function value(string $sql, array $params = []): mixed
    {
        $statement = self::$pdo->prepare($sql);
        $statement->execute(self::bind($params));
        $value = $statement->fetchColumn();
        return $value === false ? null : $value;
    }

    /** Runs a statement and returns the number of matched rows. */
    public static function exec(string $sql, array $params = []): int
    {
        $statement = self::$pdo->prepare($sql);
        $statement->execute(self::bind($params));
        return $statement->rowCount();
    }

    /** Inserts a row for a Prisma model, filling cuid ids and timestamps like Prisma did. Returns the shaped row. */
    public static function insert(string $model, array $data): array
    {
        $meta = self::meta($model);
        foreach ($meta['cuid'] as $field) $data[$field] ??= cuid();
        $now = now();
        foreach ($meta['updatedAt'] as $field) $data[$field] ??= $now;
        if (isset($meta['columns']['createdAt'])) $data['createdAt'] ??= $now;
        $columns = array_keys($data);
        $sql = sprintf(
            'INSERT INTO `%s` (%s) VALUES (%s)',
            $model,
            implode(', ', array_map(fn ($c) => "`$c`", $columns)),
            implode(', ', array_fill(0, count($columns), '?')),
        );
        self::exec($sql, array_values(self::encode($model, $data)));
        return self::shape($model, $data);
    }

    /** Updates rows matching $where (column => value). Sets @updatedAt columns. Returns matched rows. */
    public static function update(string $model, array $where, array $data): int
    {
        $meta = self::meta($model);
        foreach ($meta['updatedAt'] as $field) $data[$field] ??= now();
        $set = implode(', ', array_map(fn ($c) => "`$c` = ?", array_keys($data)));
        [$clause, $params] = self::where($where);
        return self::exec("UPDATE `$model` SET $set WHERE $clause", [...array_values(self::encode($model, $data)), ...$params]);
    }

    public static function delete(string $model, array $where): int
    {
        [$clause, $params] = self::where($where);
        return self::exec("DELETE FROM `$model` WHERE $clause", $params);
    }

    public static function find(string $model, array $where): ?array
    {
        [$clause, $params] = self::where($where);
        return self::shape($model, self::one("SELECT * FROM `$model` WHERE $clause LIMIT 1", $params));
    }

    public static function findAll(string $model, array $where = [], string $order = ''): array
    {
        [$clause, $params] = self::where($where);
        $sql = "SELECT * FROM `$model` WHERE $clause" . ($order ? " ORDER BY $order" : '');
        return self::shapeAll($model, self::all($sql, $params));
    }

    public static function transaction(callable $work): mixed
    {
        self::$pdo->beginTransaction();
        try {
            $result = $work();
            self::$pdo->commit();
            return $result;
        } catch (Throwable $error) {
            if (self::$pdo->inTransaction()) self::$pdo->rollBack();
            throw $error;
        }
    }

    /** Converts a raw MySQL row to the JSON shape Prisma produced (ints, booleans, ISO dates, decoded JSON). */
    public static function shape(string $model, ?array $row): ?array
    {
        if ($row === null) return null;
        $columns = self::meta($model)['columns'];
        foreach ($row as $key => $value) {
            $type = $columns[$key] ?? null;
            if ($value === null || $type === null) continue;
            $row[$key] = match ($type) {
                'int' => (int) $value,
                'float' => (float) $value,
                'bool' => (bool) (int) $value,
                'datetime' => iso($value),
                'json' => is_string($value) ? json_decode($value, true) : $value,
                default => $value,
            };
        }
        return $row;
    }

    public static function shapeAll(string $model, array $rows): array
    {
        return array_map(fn ($row) => self::shape($model, $row), $rows);
    }

    /** Picks the columns of $model out of a joined row whose keys are prefixed "$prefix.". */
    public static function pick(string $model, array $row, string $prefix): ?array
    {
        $out = [];
        foreach ($row as $key => $value) {
            if (str_starts_with($key, "$prefix.")) $out[substr($key, strlen($prefix) + 1)] = $value;
        }
        if (!$out || ($out['id'] ?? null) === null && array_key_exists('id', $out)) return null;
        return self::shape($model, $out);
    }

    /** SELECT list aliasing every column of $model as "prefix.column". */
    public static function cols(string $model, string $alias): string
    {
        return implode(', ', array_map(
            fn ($c) => "$alias.`$c` AS `$alias.$c`",
            array_keys(self::meta($model)['columns']),
        ));
    }

    private static function meta(string $model): array
    {
        return self::$schema[$model] ?? fail(500, "Unknown model $model");
    }

    private static function encode(string $model, array $data): array
    {
        $columns = self::meta($model)['columns'];
        foreach ($data as $key => $value) {
            $type = $columns[$key] ?? null;
            if ($value === null) continue;
            if ($type === 'json') $data[$key] = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            elseif ($type === 'bool') $data[$key] = $value ? 1 : 0;
            elseif ($type === 'datetime' && $value instanceof DateTimeInterface) $data[$key] = $value->format('Y-m-d H:i:s.v');
        }
        return $data;
    }

    private static function where(array $where): array
    {
        if (!$where) return ['1 = 1', []];
        $parts = [];
        $params = [];
        foreach ($where as $column => $value) {
            if ($value === null) {
                $parts[] = "`$column` IS NULL";
            } elseif (is_array($value)) {
                if (!$value) {
                    $parts[] = '0 = 1';
                    continue;
                }
                $parts[] = "`$column` IN (" . implode(', ', array_fill(0, count($value), '?')) . ')';
                array_push($params, ...array_values($value));
            } else {
                $parts[] = "`$column` = ?";
                $params[] = is_bool($value) ? ($value ? 1 : 0) : $value;
            }
        }
        return [implode(' AND ', $parts), $params];
    }

    private static function bind(array $params): array
    {
        return array_map(fn ($v) => is_bool($v) ? ($v ? 1 : 0) : $v, $params);
    }
}

/** IN (...) placeholder list for a non-empty array. */
function in_list(array $values): string
{
    return $values ? implode(', ', array_fill(0, count($values), '?')) : 'NULL';
}

// ---------------------------------------------------------------- small helpers

function now(int $offsetSeconds = 0): string
{
    $time = microtime(true) + $offsetSeconds;
    return gmdate('Y-m-d H:i:s', (int) $time) . sprintf('.%03d', (int) (($time - floor($time)) * 1000));
}

function iso(string $mysql): string
{
    $date = DateTimeImmutable::createFromFormat('Y-m-d H:i:s.v', strlen($mysql) === 19 ? "$mysql.000" : $mysql, new DateTimeZone('UTC'));
    if (!$date) $date = new DateTimeImmutable($mysql, new DateTimeZone('UTC'));
    return $date->format('Y-m-d\TH:i:s.v\Z');
}

function ms_now(): int
{
    return (int) floor(microtime(true) * 1000);
}

/** Collision-resistant id in the same shape as Prisma's cuid(): "c" + 24 base36 chars. */
function cuid(): string
{
    static $counter = null;
    $counter ??= random_int(0, 1679615);
    $counter = ($counter + 1) % 1679616;
    $pad = fn (string $s, int $n) => substr(str_pad($s, $n, '0', STR_PAD_LEFT), -$n);
    $time = $pad(base_convert((string) ms_now(), 10, 36), 8);
    $count = $pad(base_convert((string) $counter, 10, 36), 4);
    $finger = $pad(base_convert((string) ((getmypid() ?: random_int(0, 99999)) % 1679616), 10, 36), 4);
    $random = $pad(base_convert((string) random_int(0, 1679615), 10, 36), 4)
        . $pad(base_convert((string) random_int(0, 1679615), 10, 36), 4);
    return 'c' . $time . $count . $finger . $random;
}

function random_token(int $bytes = 32): string
{
    return bin2hex(random_bytes($bytes));
}

function slugify(string $value): string
{
    $base = trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($value)) ?? '', '-');
    $base = substr($base, 0, 60);
    return ($base !== '' ? $base : 'item') . '-' . substr(base_convert((string) random_int(0, PHP_INT_MAX), 10, 36), 0, 5);
}

function base36_upper(int $value): string
{
    return strtoupper(base_convert((string) $value, 10, 36));
}

// ---------------------------------------------------------------- HTTP

final class Request
{
    public string $method;
    public string $path;
    public array $query;
    public array $body;
    public array $cookies;
    public string $ip;
    public array $params = [];
    public ?array $user = null;

    public static function capture(): self
    {
        $request = new self();
        $request->method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        $position = strpos($uri, '/api/v1');
        $path = $position === false ? $uri : substr($uri, $position + 7);
        $request->path = '/' . trim($path, '/');
        $request->query = $_GET;
        $raw = file_get_contents('php://input') ?: '';
        $decoded = $raw !== '' ? json_decode($raw, true) : [];
        $request->body = is_array($decoded) ? $decoded : [];
        $request->cookies = $_COOKIE;
        $request->ip = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        $request->ip = trim(explode(',', $request->ip)[0]);
        return $request;
    }

    public function header(string $name): ?string
    {
        $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
        return $_SERVER[$key] ?? ($name === 'authorization' ? ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? null) : null);
    }

    public function input(string $key, mixed $default = null): mixed
    {
        return $this->body[$key] ?? $default;
    }
}

function json_response(mixed $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
}

final class Router
{
    /** @var array<int, array{0:string,1:string,2:callable,3:bool}> */
    private array $routes = [];

    public function add(string $method, string $pattern, callable $handler, bool $public = false): void
    {
        $this->routes[] = [$method, $pattern, $handler, $public];
    }

    public function get(string $p, callable $h, bool $public = false): void { $this->add('GET', $p, $h, $public); }
    public function post(string $p, callable $h, bool $public = false): void { $this->add('POST', $p, $h, $public); }
    public function patch(string $p, callable $h, bool $public = false): void { $this->add('PATCH', $p, $h, $public); }
    public function delete(string $p, callable $h, bool $public = false): void { $this->add('DELETE', $p, $h, $public); }

    public function dispatch(Request $request): mixed
    {
        $pathMatched = false;
        foreach ($this->routes as [$method, $pattern, $handler, $public]) {
            $regex = '#^' . preg_replace('#\{(\w+)\}#', '(?P<$1>[^/]+)', $pattern) . '$#';
            if (!preg_match($regex, $request->path, $match)) continue;
            $pathMatched = true;
            if ($method !== $request->method) continue;
            $request->params = array_map('urldecode', array_filter($match, 'is_string', ARRAY_FILTER_USE_KEY));
            $request->user = Auth::fromRequest($request, $public);
            return $handler($request);
        }
        if ($pathMatched) fail(405, "Cannot {$request->method} /api/v1{$request->path}");
        fail(404, "Cannot {$request->method} /api/v1{$request->path}");
    }
}

// ---------------------------------------------------------------- cookies

function cookie_options(string $path, int $maxAgeSeconds, bool $httpOnly = true): array
{
    $secure = (($_SERVER['HTTPS'] ?? '') !== '' && $_SERVER['HTTPS'] !== 'off')
        || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
    return [
        'expires' => $maxAgeSeconds > 0 ? time() + $maxAgeSeconds : time() - 3600,
        'path' => $path,
        'secure' => $secure,
        'httponly' => $httpOnly,
        'samesite' => 'Lax',
    ];
}

function write_session_cookies(string $access, string $refresh, array $roles): void
{
    setcookie('kracs_access', $access, cookie_options('/', 15 * 60));
    setcookie('kracs_refresh', $refresh, cookie_options('/api/v1/auth', 30 * 24 * 3600));
    setcookie('kracs_role', implode(',', $roles), cookie_options('/', 30 * 24 * 3600, false));
}

function clear_session_cookies(): void
{
    setcookie('kracs_access', '', cookie_options('/', 0));
    setcookie('kracs_refresh', '', cookie_options('/api/v1/auth', 0));
    setcookie('kracs_role', '', cookie_options('/', 0, false));
}

function write_guest_cookie(string $token): void
{
    setcookie('kracs_guest', $token, cookie_options('/', 30 * 24 * 3600));
}

// ---------------------------------------------------------------- JWT (HS256)

final class Jwt
{
    public static function sign(array $payload, int $ttlSeconds): string
    {
        $now = time();
        $payload += ['iat' => $now, 'exp' => $now + $ttlSeconds];
        $segments = [self::b64(json_encode(['alg' => 'HS256', 'typ' => 'JWT'])), self::b64(json_encode($payload))];
        $segments[] = self::b64(hash_hmac('sha256', implode('.', $segments), self::secret(), true));
        return implode('.', $segments);
    }

    public static function verify(string $token): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) return null;
        $expected = self::b64(hash_hmac('sha256', "$parts[0].$parts[1]", self::secret(), true));
        if (!hash_equals($expected, $parts[2])) return null;
        $header = json_decode(self::unb64($parts[0]), true);
        if (($header['alg'] ?? '') !== 'HS256') return null;
        $payload = json_decode(self::unb64($parts[1]), true);
        if (!is_array($payload) || (int) ($payload['exp'] ?? 0) < time()) return null;
        return $payload;
    }

    private static function secret(): string
    {
        $secret = Config::get('JWT_ACCESS_SECRET');
        if (!$secret || strlen($secret) < 32) fail(500, 'JWT_ACCESS_SECRET is not configured.');
        return $secret;
    }

    private static function b64(string $raw): string
    {
        return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
    }

    private static function unb64(string $text): string
    {
        return base64_decode(strtr($text, '-_', '+/')) ?: '';
    }
}

// ---------------------------------------------------------------- auth context

final class Auth
{
    public static function fromRequest(Request $request, bool $public): ?array
    {
        $header = $request->header('authorization') ?? '';
        $token = str_starts_with($header, 'Bearer ') ? substr($header, 7) : ($request->cookies['kracs_access'] ?? null);
        if (!$token) {
            if ($public) return null;
            fail(401, 'Sign in to continue.');
        }
        $payload = Jwt::verify($token);
        if (!$payload) {
            if ($public) return null;
            fail(401, 'Your session expired. Sign in again.');
        }
        $user = self::load((string) $payload['sub']);
        if (!$user || $user['status'] === 'BLOCKED') {
            if ($public) return null;
            fail(401, 'This account cannot sign in.');
        }
        return $user;
    }

    /** Builds the AuthUser shape the web app expects. */
    public static function load(string $userId): ?array
    {
        $user = Db::one('SELECT id, name, email, phone, status FROM `User` WHERE id = ?', [$userId]);
        if (!$user) return null;
        $customer = Db::one('SELECT id, language FROM `Customer` WHERE userId = ?', [$userId]);
        $seller = Db::one('SELECT id, status FROM `Seller` WHERE userId = ?', [$userId]);
        $roles = array_column(Db::all(
            'SELECT r.name FROM `UserRole` ur JOIN `Role` r ON r.id = ur.roleId WHERE ur.userId = ? ORDER BY r.name',
            [$userId],
        ), 'name');
        $permissions = array_column(Db::all(
            'SELECT p.`key` FROM `UserRole` ur JOIN `RolePermission` rp ON rp.roleId = ur.roleId
             JOIN `Permission` p ON p.id = rp.permissionId WHERE ur.userId = ?',
            [$userId],
        ), 'key');
        return [
            'id' => $user['id'],
            'name' => $user['name'],
            'email' => $user['email'],
            'phone' => $user['phone'],
            'status' => $user['status'],
            'roles' => $roles,
            'permissions' => $permissions,
            'customerId' => $customer['id'] ?? null,
            'sellerId' => $seller['id'] ?? null,
            'sellerStatus' => $seller['status'] ?? null,
            'language' => $customer['language'] ?? 'en',
        ];
    }

    public static function requireRole(?array $user, string ...$roles): array
    {
        if (!$user) fail(401, 'Sign in to continue.');
        if (in_array('SUPER_ADMIN', $user['roles'], true)) return $user;
        foreach ($roles as $role) {
            if (in_array($role, $user['roles'], true)) return $user;
        }
        fail(403, 'You do not have access to this.');
    }
}

// ---------------------------------------------------------------- rate limiting (file based)

function rate_limit(string $key, int $limit, int $windowSeconds): void
{
    $dir = sys_get_temp_dir() . '/kracs-rate';
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    $file = $dir . '/' . sha1($key);
    $handle = @fopen($file, 'c+');
    if (!$handle) return;
    flock($handle, LOCK_EX);
    $state = json_decode(stream_get_contents($handle) ?: '', true);
    $now = time();
    if (!is_array($state) || $state['reset'] < $now) {
        $state = ['count' => 0, 'reset' => $now + $windowSeconds];
    }
    $state['count']++;
    ftruncate($handle, 0);
    rewind($handle);
    fwrite($handle, json_encode($state));
    flock($handle, LOCK_UN);
    fclose($handle);
    if ($state['count'] > $limit) fail(429, 'Too many attempts. Wait a moment and try again.');
}

// ---------------------------------------------------------------- validation

final class V
{
    /** @param array<string, callable(mixed): mixed> $rules */
    public static function check(array $body, array $rules): array
    {
        $out = [];
        $errors = [];
        foreach ($rules as $field => $rule) {
            try {
                $value = $rule($body[$field] ?? null);
                if ($value !== null) $out[$field] = $value;
            } catch (InvalidArgumentException $error) {
                $errors[] = "$field: " . $error->getMessage();
            }
        }
        if ($errors) fail(400, implode('; ', $errors));
        return $out;
    }

    public static function string(int $min = 0, int $max = 100000, bool $optional = false, ?string $pattern = null, ?string $message = null, bool $trim = false): callable
    {
        return function ($value) use ($min, $max, $optional, $pattern, $message, $trim) {
            if ($value === null) {
                if ($optional) return null;
                throw new InvalidArgumentException('Required');
            }
            if (!is_string($value)) throw new InvalidArgumentException('Expected string');
            if ($trim) $value = trim($value);
            $length = mb_strlen($value);
            if ($length < $min) throw new InvalidArgumentException($message ?? "String must contain at least $min character(s)");
            if ($length > $max) throw new InvalidArgumentException($message ?? "String must contain at most $max character(s)");
            if ($pattern && !preg_match($pattern, $value)) throw new InvalidArgumentException($message ?? 'Invalid');
            return $value;
        };
    }

    public static function email(): callable
    {
        return function ($value) {
            if (!is_string($value) || !filter_var($value, FILTER_VALIDATE_EMAIL)) throw new InvalidArgumentException('Invalid email');
            return $value;
        };
    }

    public static function int(int $min = PHP_INT_MIN, int $max = PHP_INT_MAX, bool $optional = false): callable
    {
        return function ($value) use ($min, $max, $optional) {
            if ($value === null) {
                if ($optional) return null;
                throw new InvalidArgumentException('Required');
            }
            if (!is_int($value)) throw new InvalidArgumentException('Expected integer');
            if ($value < $min) throw new InvalidArgumentException("Number must be greater than or equal to $min");
            if ($value > $max) throw new InvalidArgumentException("Number must be less than or equal to $max");
            return $value;
        };
    }

    public static function bool(bool $optional = true): callable
    {
        return function ($value) use ($optional) {
            if ($value === null) {
                if ($optional) return null;
                throw new InvalidArgumentException('Required');
            }
            if (!is_bool($value)) throw new InvalidArgumentException('Expected boolean');
            return $value;
        };
    }

    public static function enum(array $allowed, ?string $default = null): callable
    {
        return function ($value) use ($allowed, $default) {
            if ($value === null && $default !== null) return $default;
            if (!in_array($value, $allowed, true)) {
                throw new InvalidArgumentException("Invalid enum value. Expected '" . implode("' | '", $allowed) . "'");
            }
            return $value;
        };
    }

    public static function object(array $rules, bool $optional = true): callable
    {
        return function ($value) use ($rules, $optional) {
            if ($value === null) {
                if ($optional) return null;
                throw new InvalidArgumentException('Required');
            }
            if (!is_array($value)) throw new InvalidArgumentException('Expected object');
            return V::check($value, $rules);
        };
    }

    /** Indian mobile number, normalised to 10 digits (same rules as @kracs/validation). */
    public static function indianMobile(): callable
    {
        return function ($value) {
            $digits = preg_replace('/\D/', '', is_string($value) ? trim($value) : '');
            if (strlen($digits) === 12 && str_starts_with($digits, '91')) $digits = substr($digits, 2);
            elseif (strlen($digits) === 11 && str_starts_with($digits, '0')) $digits = substr($digits, 1);
            if (!preg_match('/^[6-9]\d{9}$/', $digits)) throw new InvalidArgumentException('Enter a valid 10-digit Indian mobile number.');
            return $digits;
        };
    }

    public static function address(bool $optional = true): callable
    {
        return self::object([
            'label' => self::string(0, 40, true),
            'line1' => self::string(3, 160),
            'line2' => self::string(0, 160, true),
            'city' => self::string(2, 80),
            'state' => self::string(2, 80),
            'pincode' => self::string(6, 6, false, '/^\d{6}$/'),
            'phone' => self::string(10, 10, false, '/^\d{10}$/'),
            'isDefault' => self::bool(),
        ], $optional);
    }
}
