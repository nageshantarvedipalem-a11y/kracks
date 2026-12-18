<?php
// Database setup for hosting without Node.js:
//  1. applies apps/api/prisma/migrations/*/migration.sql in order, recorded in Prisma's own
//     _prisma_migrations table (same checksums), so Prisma and PHP agree on what is applied;
//  2. optionally loads the demo catalogue (demo.sql, built by CI) into an empty shop;
//  3. inserts the rows the shop cannot work without (roles, permissions, settings, delivery rules, categories);
//  4. creates the platform admin from ADMIN_EMAIL / ADMIN_PASSWORD, if those are configured.
// Runs automatically on the first API request after a deploy, under a MySQL lock.

declare(strict_types=1);

const BOOTSTRAP_VERSION = 3;

final class Migrator
{
    public static function ensure(string $migrationsDir, string $stateFile, ?string $demoFile): void
    {
        $names = self::migrationNames($migrationsDir);
        $wantDemo = Config::get('SEED_DEMO') === 'true' && $demoFile && is_file($demoFile);
        $fingerprint = sha1(implode(',', $names) . '|' . BOOTSTRAP_VERSION . '|' . ($wantDemo ? 'demo' : '') . '|' . (Config::get('ADMIN_EMAIL') ?? ''));
        if (is_file($stateFile) && trim((string) file_get_contents($stateFile)) === $fingerprint) return;

        if ((int) Db::value("SELECT GET_LOCK('kracs_migrate', 60)") !== 1) fail(503, 'The shop is updating. Try again in a minute.');
        try {
            self::createMigrationsTable();
            $applied = array_column(Db::all('SELECT migration_name FROM `_prisma_migrations` WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL'), 'migration_name');
            foreach ($names as $name) {
                if (!in_array($name, $applied, true)) self::apply($migrationsDir, $name);
            }
            if ($wantDemo) self::loadDemo($demoFile);
            self::bootstrap();
            self::ensureAdmin();
            @file_put_contents($stateFile, $fingerprint);
        } finally {
            Db::value("SELECT RELEASE_LOCK('kracs_migrate')");
        }
    }

    private static function migrationNames(string $dir): array
    {
        $names = array_map('basename', glob($dir . '/*', GLOB_ONLYDIR) ?: []);
        $names = array_values(array_filter($names, fn ($n) => is_file("$dir/$n/migration.sql")));
        sort($names, SORT_STRING);
        return $names;
    }

    private static function createMigrationsTable(): void
    {
        // Same definition Prisma uses for MySQL.
        Db::exec('CREATE TABLE IF NOT EXISTS `_prisma_migrations` (
            `id` VARCHAR(36) PRIMARY KEY NOT NULL,
            `checksum` VARCHAR(64) NOT NULL,
            `finished_at` DATETIME(3),
            `migration_name` VARCHAR(255) NOT NULL,
            `logs` TEXT,
            `rolled_back_at` DATETIME(3),
            `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
            `applied_steps_count` INTEGER UNSIGNED NOT NULL DEFAULT 0
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    }

    private static function apply(string $dir, string $name): void
    {
        $sql = (string) file_get_contents("$dir/$name/migration.sql");
        // A previous attempt that failed part-way is retried; keep one record per migration, as Prisma does.
        Db::exec('DELETE FROM `_prisma_migrations` WHERE migration_name = ? AND finished_at IS NULL', [$name]);
        $id = sprintf('%s-%s-4%s-a%s-%s', bin2hex(random_bytes(4)), bin2hex(random_bytes(2)), substr(bin2hex(random_bytes(2)), 1), substr(bin2hex(random_bytes(2)), 1), bin2hex(random_bytes(6)));
        Db::exec('INSERT INTO `_prisma_migrations` (id, checksum, migration_name, started_at, applied_steps_count) VALUES (?, ?, ?, ?, 0)', [$id, hash('sha256', $sql), $name, now()]);
        try {
            foreach (split_sql($sql) as $statement) Db::$pdo->exec($statement);
        } catch (Throwable $error) {
            Db::exec('UPDATE `_prisma_migrations` SET logs = ? WHERE id = ?', [$error->getMessage(), $id]);
            throw new RuntimeException("Migration $name failed: " . $error->getMessage(), 0, $error);
        }
        Db::exec('UPDATE `_prisma_migrations` SET finished_at = ?, applied_steps_count = 1 WHERE id = ?', [now(), $id]);
    }

    private static function loadDemo(string $file): void
    {
        $users = (int) Db::value('SELECT COUNT(*) FROM `User`');
        $products = (int) Db::value('SELECT COUNT(*) FROM `Product`');
        if ($users > 0 || $products > 0) {
            error_log('[kracs] SEED_DEMO is on but the shop already has users or products; demo data was not loaded.');
            return;
        }
        // Only setup rows can exist here; clear them so the demo rows (with their own ids) fit.
        Db::$pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
        try {
            foreach (['RolePermission', 'Role', 'Permission', 'DeliveryRule', 'AppSetting', 'Category'] as $table) {
                Db::$pdo->exec("DELETE FROM `$table`");
            }
            foreach (split_sql((string) file_get_contents($file)) as $statement) Db::$pdo->exec($statement);
        } finally {
            Db::$pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
        }
    }

    /**
     * The platform admin. demo.sql deliberately ships without one: scripts/build-php-demo.sh deletes
     * admin@kracs.test so a live shop never inherits an account whose password is printed in the
     * README. A real site therefore has no way in until this runs, so the account comes from
     * ADMIN_EMAIL / ADMIN_PASSWORD in api/config.php, which CI writes from repository secrets.
     *
     * The configured password is the source of truth: it is reapplied whenever this runs, and any
     * lockout from failed attempts is cleared. Change the password by changing the secret.
     */
    private static function ensureAdmin(): void
    {
        $email = strtolower(trim((string) Config::get('ADMIN_EMAIL', '')));
        $password = (string) Config::get('ADMIN_PASSWORD', '');
        if ($email === '' || $password === '') return;

        // Mirrors modules/auth.php so a hash made here verifies there. Older PHP builds without
        // argon2 fall back to bcrypt, which password_verify() reads just as well.
        $hash = defined('PASSWORD_ARGON2ID')
            ? password_hash($password, PASSWORD_ARGON2ID, ['memory_cost' => 19456, 'time_cost' => 2, 'threads' => 1])
            : password_hash($password, PASSWORD_DEFAULT);

        $user = Db::find('User', ['email' => $email]);
        if ($user) {
            Db::update('User', ['id' => $user['id']], ['passwordHash' => $hash, 'failedAttempts' => 0, 'lockedUntil' => null]);
        } else {
            $user = Db::insert('User', ['name' => (string) Config::get('ADMIN_NAME', 'Platform admin'), 'email' => $email, 'passwordHash' => $hash]);
        }

        $role = Db::find('Role', ['name' => 'SUPER_ADMIN']);
        if ($role && !Db::find('UserRole', ['userId' => $user['id'], 'roleId' => $role['id']])) {
            Db::insert('UserRole', ['userId' => $user['id'], 'roleId' => $role['id']]);
        }
    }

    /** Rows the shop needs to work. Mirrors the setup part of apps/api/prisma/seed.ts; only adds what is missing. */
    private static function bootstrap(): void
    {
        $permissions = ['orders.refund', 'payouts.manage', 'catalog.moderate', 'sellers.review'];
        foreach ($permissions as $key) {
            if (!Db::find('Permission', ['key' => $key])) Db::insert('Permission', ['key' => $key]);
        }
        foreach (['CUSTOMER', 'SELLER', 'ADMIN_STAFF', 'SUPER_ADMIN'] as $name) {
            $role = Db::find('Role', ['name' => $name]) ?? Db::insert('Role', ['name' => $name]);
            if ($name !== 'SUPER_ADMIN' && $name !== 'ADMIN_STAFF') continue;
            foreach (Db::findAll('Permission') as $permission) {
                if ($name === 'ADMIN_STAFF' && $permission['key'] === 'payouts.manage') continue;
                if (!Db::find('RolePermission', ['roleId' => $role['id'], 'permissionId' => $permission['id']])) {
                    Db::insert('RolePermission', ['roleId' => $role['id'], 'permissionId' => $permission['id']]);
                }
            }
        }
        $rules = [
            ['pincode' => '*', 'serviceable' => true, 'chargePaise' => 4900, 'freeAbovePaise' => 49900, 'codAllowed' => true],
            ['pincode' => '999999', 'serviceable' => false, 'chargePaise' => 0, 'freeAbovePaise' => 0, 'codAllowed' => false],
        ];
        foreach ($rules as $rule) {
            if (!Db::find('DeliveryRule', ['pincode' => $rule['pincode']])) Db::insert('DeliveryRule', $rule);
        }
        $settings = [
            'defaultCommissionBps' => 1000, 'gstBps' => 500, 'returnWindowDays' => 7, 'pointValuePaise' => 10,
            'pointsPerHundredRupees' => 1, 'rewardCapBps' => 2000, 'reservationMinutes' => 15, 'referralPoints' => 100,
        ];
        foreach ($settings as $key => $value) {
            if (!Db::find('AppSetting', ['key' => $key])) Db::insert('AppSetting', ['key' => $key, 'value' => $value]);
        }
        $img = fn (string $id) => "https://images.unsplash.com/$id?auto=format&fit=crop&w=1400&q=80";
        // KRACS is kitchen-only: the nine categories of the shop menu (same slugs as apps/api/prisma/seed.ts).
        $categories = [
            ['name' => 'Kitchen Organizers', 'slug' => 'kitchen-organizers', 'imageUrl' => $img('photo-1786413847287-b746f56cd1af'), 'commissionRateBps' => 1000],
            ['name' => 'Cooking Tools', 'slug' => 'cooking-tools', 'imageUrl' => $img('photo-1593618998160-e34014e67546'), 'commissionRateBps' => 1000],
            ['name' => 'Storage Solutions', 'slug' => 'storage-solutions', 'imageUrl' => $img('photo-1621318551436-68573392fd5c'), 'commissionRateBps' => 1000],
            ['name' => 'Cleaning Essentials', 'slug' => 'cleaning-essentials', 'imageUrl' => $img('photo-1563453392212-326f5e854473'), 'commissionRateBps' => 1000],
            ['name' => 'Food Choppers', 'slug' => 'food-choppers', 'imageUrl' => $img('photo-1620706857370-e1b9770e8bb1'), 'commissionRateBps' => 1000],
            ['name' => 'Spice Racks', 'slug' => 'spice-racks', 'imageUrl' => $img('photo-1596040033229-a9821ebd058d'), 'commissionRateBps' => 1000],
            ['name' => 'Oil Dispensers', 'slug' => 'oil-dispensers', 'imageUrl' => $img('photo-1552592074-ea7a91b851b3'), 'commissionRateBps' => 1000],
            ['name' => 'Sink Accessories', 'slug' => 'sink-accessories', 'imageUrl' => $img('photo-1780930425732-6fe2d9de072f'), 'commissionRateBps' => 1000],
            ['name' => 'Kitchen Essentials', 'slug' => 'home-essentials', 'imageUrl' => $img('photo-1633536705119-bcc37bf6c84e'), 'commissionRateBps' => 1000],
        ];
        foreach ($categories as $category) {
            if (!Db::find('Category', ['slug' => $category['slug']])) Db::insert('Category', $category);
        }
    }
}

/** Splits a SQL script into statements on ";" outside quotes and comments (handles mysqldump output). */
function split_sql(string $sql): array
{
    $statements = [];
    $current = '';
    $length = strlen($sql);
    $quote = null;
    for ($i = 0; $i < $length; $i++) {
        $char = $sql[$i];
        if ($quote !== null) {
            $current .= $char;
            if ($char === '\\' && $quote !== '`' && $i + 1 < $length) {
                $current .= $sql[++$i];
            } elseif ($char === $quote) {
                if ($i + 1 < $length && $sql[$i + 1] === $quote) $current .= $sql[++$i];
                else $quote = null;
            }
            continue;
        }
        if ($char === "'" || $char === '"' || $char === '`') {
            $quote = $char;
            $current .= $char;
        } elseif ($char === '-' && substr($sql, $i, 3) === '-- ' || $char === '#') {
            $end = strpos($sql, "\n", $i);
            $i = $end === false ? $length : $end;
        } elseif ($char === '/' && substr($sql, $i, 2) === '/*' && substr($sql, $i, 3) !== '/*!') {
            $end = strpos($sql, '*/', $i + 2);
            $i = $end === false ? $length : $end + 1;
        } elseif ($char === ';') {
            if (trim($current) !== '') $statements[] = trim($current);
            $current = '';
        } else {
            $current .= $char;
        }
    }
    if (trim($current) !== '') $statements[] = trim($current);
    return $statements;
}
