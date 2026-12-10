<?php

/**
 * MySQL/MariaDB concurrency harness.
 *
 *   docker compose exec -e CONCURRENCY_DB_DATABASE=repouso_care_concurrency api \
 *       php tests/Concurrency/run.php
 *
 * It runs `migrate:fresh` on the scratch database only (bootstrap.php refuses
 * any other). Two groups of checks:
 *
 * S1-S5, medication unit coordination: this process holds the medication row
 * lock while a second PHP process attempts the conflicting write. "The child
 * is blocked" means it did not finish within BLOCK_PROBE_SECONDS, which shows
 * the lock is effective but does not prove it by itself. The deadlock rounds
 * of S5 are probabilistic (the interleaving is up to the scheduler).
 *
 * TASK-772, resident exit (TASK-770, scenarios 1-5) and facility closing
 * (TASK-765, scenarios 6-9): two child processes run the real operations. The
 * "holder" runs its operation inside an outer transaction and keeps its locks;
 * the "waiter" then runs the other operation. Before the holder commits, this
 * process reads the server's lock-wait views and records which session waits
 * for which lock held by which session. A round whose wait could not be
 * observed is reported INCONCLUSIVE, whatever the final state. Each round
 * runs on fresh records and, for dose scenarios, on its own fixed day with a
 * frozen application clock.
 *
 * Exit code: 0 all passed, 1 a check failed, 3 no failure but some round was
 * inconclusive.
 */

use App\Enums\MedicationScheduleStatus;
use App\Models\Employee;
use App\Models\EmployeePosition;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\User;
use App\Models\Wing;
use App\Services\MedicationLockCoordinator;
use App\Services\MedicationWriteService;
use App\Services\PrescriptionWriteService;
use App\Services\SystemSettingsService;
use Carbon\Carbon;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

require __DIR__.'/bootstrap.php';

const BLOCK_PROBE_SECONDS = 2;
const WAIT_PROBE_SECONDS = 10;
const PROCESSLIST_WAIT_MS = 500;
const DEADLOCK_ROUNDS = 15;
const CHILD_TIMEOUT_SECONDS = 60;
const FIRST_DAY = '2030-03-01';

$app = concurrency_boot();
$failures = [];
$rounds = [];
$current = null;

function check(string $name, bool $ok, string $detail = ''): void
{
    global $failures, $current, $rounds;
    echo ($ok ? '  PASS  ' : '  FAIL  ').$name.($ok || $detail === '' ? '' : " -> {$detail}")."\n";
    if (! $ok) {
        $failures[] = ($current !== null ? "[{$current}] " : '').$name;
        if ($current !== null) {
            $rounds[$current]['failed'] = true;
        }
    }
}

function beginRound(string $label, string $description): void
{
    global $current, $rounds;
    $current = $label;
    $rounds[$label] = ['failed' => false, 'inconclusive' => null, 'evidence' => null];
    echo "\n{$label}: {$description}\n";
}

function inconclusive(string $reason): void
{
    global $current, $rounds;
    echo "  INCONCLUSIVE  {$reason}\n";
    $rounds[$current]['inconclusive'] = $reason;
}

function endRound(): void
{
    global $current;
    $current = null;
}

function spawn(string $scenario, array $args): array
{
    $root = dirname(__DIR__, 2);
    $stderr = tempnam(sys_get_temp_dir(), 'concurrency-child-');
    $process = proc_open(
        [PHP_BINARY, 'tests/Concurrency/child.php', $scenario, json_encode($args)],
        [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['file', $stderr, 'w']],
        $pipes,
        $root,
        getenv(),
    );

    return ['process' => $process, 'stdin' => $pipes[0], 'stdout' => $pipes[1], 'stderr' => $stderr, 'scenario' => $scenario];
}

function readChildLine(array $child, float $timeoutSeconds): ?string
{
    $read = [$child['stdout']];
    $write = $except = null;
    $seconds = (int) floor($timeoutSeconds);
    $micro = (int) (($timeoutSeconds - $seconds) * 1_000_000);

    if (stream_select($read, $write, $except, $seconds, $micro) === 1) {
        $line = fgets($child['stdout']);

        return $line === false ? null : trim($line);
    }

    return null;
}

function send(array $child, string $line): void
{
    fwrite($child['stdin'], $line."\n");
    fflush($child['stdin']);
}

/** @return array{connection: int, isolation: ?string}|null */
function ready(array $child): ?array
{
    $line = readChildLine($child, 30);

    return $line !== null && str_starts_with($line, 'READY') ? json_decode(trim(substr($line, 5)), true) : null;
}

function decodeResult(?string $line, array $child): array
{
    $decoded = $line !== null ? json_decode($line, true) : null;

    return $decoded ?? ['status' => 'error', 'class' => 'NoResult', 'message' => trim((string) @file_get_contents($child['stderr'])) ?: 'child produced no result'];
}

function closeChild(array $child): void
{
    @fclose($child['stdin']);
    @fclose($child['stdout']);
    proc_close($child['process']);
    @unlink($child['stderr']);
}

function finish(array $child): array
{
    $result = decodeResult(readChildLine($child, CHILD_TIMEOUT_SECONDS), $child);
    closeChild($child);

    return $result;
}

// ---------------------------------------------------------------------------
// Server facts and lock-wait evidence
// ---------------------------------------------------------------------------

function variable(array $names): ?string
{
    foreach ($names as $name) {
        try {
            return (string) DB::connection()->getPdo()->query("SELECT {$name}")->fetchColumn();
        } catch (PDOException) {
            continue;
        }
    }

    return null;
}

function isMariaDb(): bool
{
    static $maria = null;

    return $maria ??= str_contains(strtolower((string) variable(['VERSION()'])), 'mariadb');
}

/**
 * Lock waits of the session $thread: who blocks it and on which lock. Null
 * when the server does not let this account read the lock views.
 *
 * @return array<int, array<string, mixed>>|null
 */
function lockWaits(int $thread): ?array
{
    $sql = isMariaDb()
        ? 'SELECT r.trx_mysql_thread_id AS waiting_thread, b.trx_mysql_thread_id AS blocking_thread,
                  l.lock_mode, l.lock_type, l.lock_table, l.lock_index, l.lock_data, r.trx_query AS waiting_query
             FROM information_schema.INNODB_LOCK_WAITS w
             JOIN information_schema.INNODB_TRX r ON r.trx_id = w.requesting_trx_id
             JOIN information_schema.INNODB_TRX b ON b.trx_id = w.blocking_trx_id
             JOIN information_schema.INNODB_LOCKS l ON l.lock_id = w.requested_lock_id
            WHERE r.trx_mysql_thread_id = ?'
        : 'SELECT r.trx_mysql_thread_id AS waiting_thread, b.trx_mysql_thread_id AS blocking_thread,
                  l.LOCK_MODE AS lock_mode, l.LOCK_TYPE AS lock_type,
                  CONCAT(\'`\', l.OBJECT_SCHEMA, \'`.`\', l.OBJECT_NAME, \'`\') AS lock_table,
                  l.INDEX_NAME AS lock_index, l.LOCK_DATA AS lock_data, r.trx_query AS waiting_query
             FROM performance_schema.data_lock_waits w
             JOIN information_schema.INNODB_TRX r ON r.trx_id = w.REQUESTING_ENGINE_TRANSACTION_ID
             JOIN information_schema.INNODB_TRX b ON b.trx_id = w.BLOCKING_ENGINE_TRANSACTION_ID
             JOIN performance_schema.data_locks l ON l.ENGINE_LOCK_ID = w.REQUESTING_ENGINE_LOCK_ID
            WHERE r.trx_mysql_thread_id = ?';

    try {
        return array_map(fn ($row) => (array) $row, DB::select($sql, [$thread]));
    } catch (Throwable) {
        return null;
    }
}

/**
 * Fallback without the PROCESS privilege: the account still sees its own
 * sessions in PROCESSLIST. The waiter is running a statement on the expected
 * table while the holder sits idle inside its open transaction, and the
 * server counts a current row lock wait. It does not name the blocking session
 * or the locked row: rounds proven this way are reported as such.
 *
 * @return array<string, mixed>|null
 */
function processlistWait(int $waiterThread, int $holderThread, string $table, int $id): ?array
{
    $rows = collect(DB::select(
        'SELECT ID, COMMAND, TIME_MS, STATE, INFO FROM information_schema.PROCESSLIST WHERE ID IN (?, ?)',
        [$waiterThread, $holderThread],
    ))->keyBy(fn ($row) => (int) $row->ID);
    $waiter = $rows->get($waiterThread);
    $holder = $rows->get($holderThread);
    $waits = (int) (DB::selectOne("SHOW GLOBAL STATUS LIKE 'Innodb_row_lock_current_waits'")->Value ?? 0);

    // Prepared statements show as "Execute", with the bound values in INFO.
    $info = (string) $waiter?->INFO;
    if ($waiter !== null && $waiter->INFO !== null) {
        $GLOBALS['lastWaiterStatement'] = sprintf('%s for %.0f ms: %s', $waiter->COMMAND, (float) $waiter->TIME_MS, preg_replace('/\s+/', ' ', $info));
    }
    if ($waiter === null || $holder === null || ! in_array($waiter->COMMAND, ['Query', 'Execute'], true)
        || $holder->COMMAND !== 'Sleep' || $waits < 1
        || ! preg_match('/`'.preg_quote($table, '/').'`/i', $info)
        || ! preg_match('/(for update|lock in share mode)\s*$/i', $info)
        || ! preg_match('/`id`\s*(=\s*'.$id.'\b|in\s*\([^)]*\b'.$id.'\b[^)]*\))/i', $info)) {
        return null;
    }

    return [
        'waiting_thread' => $waiterThread, 'waiting_ms' => (float) $waiter->TIME_MS, 'state' => $waiter->STATE,
        'waiting_query' => $waiter->INFO, 'holding_thread' => $holderThread, 'holder_command' => $holder->COMMAND,
        'row_lock_current_waits' => $waits,
    ];
}

function describeWait(array $row): string
{
    $query = preg_replace('/\s+/', ' ', (string) ($row['waiting_query'] ?? ''));

    return sprintf(
        'session %d waits for %s %s lock on %s (index %s, data %s), held by session %d; query: %s',
        $row['waiting_thread'], $row['lock_mode'], $row['lock_type'], $row['lock_table'],
        $row['lock_index'] ?? '-', $row['lock_data'] ?? '-', $row['blocking_thread'],
        mb_strimwidth($query, 0, 160, '...'),
    );
}

/**
 * Run $holder inside an outer transaction in one child, then $waiter in
 * another, and record the waiter's lock wait before the holder commits.
 *
 * @param  array{actor: string, scenario: string, args: array}  $holder
 * @param  array{actor: string, scenario: string, args: array}  $waiter
 * @param  array{table: string, id: int}  $expected  the row the waiter must wait for
 */
function race(array $holder, array $waiter, array $expected): array
{
    $h = spawn($holder['scenario'], [...$holder['args'], 'role' => 'hold']);
    $w = spawn($waiter['scenario'], [...$waiter['args'], 'role' => 'wait']);
    $hSession = ready($h);
    $wSession = ready($w);

    if ($hSession === null || $wSession === null) {
        closeChild($h);
        closeChild($w);
        check('both processes started', false, 'a child did not print READY');

        return ['holder' => [], 'waiter' => [], 'held' => []];
    }

    echo "  sessions: {$holder['actor']} = {$hSession['connection']} ({$hSession['isolation']}), {$waiter['actor']} = {$wSession['connection']} ({$wSession['isolation']})\n";

    send($h, 'GO');
    $held = decodeResult(readChildLine($h, CHILD_TIMEOUT_SECONDS), $h);
    echo "  {$holder['actor']} ran and holds its locks: ".json_encode($held)."\n";

    send($w, 'GO');
    $GLOBALS['lastWaiterStatement'] = null;
    $evidence = null;
    $views = lockWaits(0) !== null;
    $listed = null;
    $early = null;
    $deadline = microtime(true) + WAIT_PROBE_SECONDS;
    while (microtime(true) < $deadline) {
        $early = readChildLine($w, 0.05);
        if ($early !== null) {
            break;
        }
        if ($views) {
            $rows = lockWaits($wSession['connection']);
            if ($rows !== null && $rows !== []) {
                $evidence = $rows;
                break;
            }
        } else {
            // Two sightings at least PROCESSLIST_WAIT_MS apart on the same statement.
            $seen = processlistWait($wSession['connection'], $hSession['connection'], $expected['table'], $expected['id']);
            if ($seen !== null && $listed !== null && $seen['waiting_query'] === $listed['waiting_query']
                && $seen['waiting_ms'] >= PROCESSLIST_WAIT_MS) {
                $listed = $seen;
                break;
            }
            $listed = $seen;
        }
        usleep(50_000);
    }
    if ($early === null && $listed !== null && $listed['waiting_ms'] < PROCESSLIST_WAIT_MS) {
        $listed = null;
    }

    // Still blocked after the evidence was taken? (the read above is the proof)
    send($h, 'COMMIT');
    $commit = decodeResult(readChildLine($h, CHILD_TIMEOUT_SECONDS), $h);
    closeChild($h);
    $result = $early !== null ? decodeResult($early, $w) : decodeResult(readChildLine($w, CHILD_TIMEOUT_SECONDS), $w);
    closeChild($w);

    check("{$holder['actor']} committed while holding", ($commit['committed'] ?? false) === true, json_encode($commit));

    if ($early !== null) {
        check("{$waiter['actor']} waited for the lock held by {$holder['actor']}", false, 'it finished while the locks were held: '.$early);
    } elseif (! $views && $listed === null) {
        inconclusive("no wait for {$expected['table']} #{$expected['id']} seen in PROCESSLIST within ".WAIT_PROBE_SECONDS.'s (no PROCESS privilege for the lock-wait views)');
        echo '  last statement seen for '.$waiter['actor'].': '.($GLOBALS['lastWaiterStatement'] ?? 'none')."\n";
    } elseif (! $views) {
        global $current, $rounds;
        $rounds[$current]['evidence'] = 'processlist';
        echo sprintf(
            "  wait (processlist): session %d ran \"%s\" for %.0f ms (state %s) while session %d (%s) sat idle in its transaction; Innodb_row_lock_current_waits = %d\n",
            $listed['waiting_thread'], mb_strimwidth(preg_replace('/\s+/', ' ', (string) $listed['waiting_query']), 0, 160, '...'),
            $listed['waiting_ms'], $listed['state'], $listed['holding_thread'], $listed['holder_command'], $listed['row_lock_current_waits'],
        );
        echo "  waited as expected (processlist): {$waiter['actor']} for {$expected['table']} #{$expected['id']} while {$holder['actor']} held its transaction\n";
    } elseif ($evidence === null) {
        inconclusive('no lock wait of '.$waiter['actor'].' observed within '.WAIT_PROBE_SECONDS.'s');
    } else {
        foreach ($evidence as $row) {
            echo '  wait: '.describeWait($row)."\n";
        }
        $match = collect($evidence)->first(fn ($row) => (int) $row['blocking_thread'] === $hSession['connection']
            && str_ends_with((string) $row['lock_table'], "`{$expected['table']}`")
            && ($row['lock_data'] === null || trim((string) $row['lock_data']) === (string) $expected['id']));
        if ($match === null) {
            inconclusive("{$waiter['actor']} waited, but not for {$expected['table']} #{$expected['id']} held by {$holder['actor']}");
        } else {
            echo "  waited as expected: {$waiter['actor']} for {$expected['table']} #{$expected['id']} held by {$holder['actor']}\n";
        }
    }

    echo "  {$waiter['actor']} result: ".json_encode($result)."\n";

    return ['holder' => $held, 'waiter' => $result];
}

// ---------------------------------------------------------------------------
// TASK-770 fixtures
// ---------------------------------------------------------------------------

function zone(): string
{
    return app(SystemSettingsService::class)->timezone();
}

/** A fixed wall-clock time on $day in the system time zone, as UTC. */
function at(string $day, string $time): Carbon
{
    return Carbon::parse("{$day} {$time}", zone())->utc();
}

function nextDay(): string
{
    static $offset = 0;

    return Carbon::parse(FIRST_DAY)->addDays($offset++)->toDateString();
}

function exitFixtures(array $medication = []): array
{
    $facility = Facility::factory()->create();
    $user = User::factory()->withRole('nurse')->create(['facility_id' => $facility->id]);
    $resident = Resident::factory()->create([
        'facility_id' => $facility->id, 'status' => 'active', 'admission_date' => '2025-01-01',
        'discharge_date' => null, 'discharged_at' => null,
    ]);
    $med = Medication::factory()->create([
        'facility_id' => $facility->id, 'stock_unit' => 'tablet', 'stock_quantity' => 100, 'status' => 'active', ...$medication,
    ]);

    return compact('facility', 'user', 'resident', 'med');
}

/** Every 6 hours from 00:00: doses at 00:00, 06:00, 12:00 and 18:00. */
function fixedPrescription(array $f, string $day): Prescription
{
    return Prescription::factory()->fixed()->create([
        'resident_id' => $f['resident']->id, 'medication_id' => $f['med']->id, 'author_id' => $f['user']->id,
        'interval_hours' => 6, 'first_dose_time' => '00:00', 'frequency_times' => ['00:00', '06:00', '12:00', '18:00'],
        'dose_quantity' => 1, 'start_date' => $day, 'end_date' => null, 'status' => 'active',
    ]);
}

function sosPrescription(array $f, string $day, Medication $med, float $quantity = 2): Prescription
{
    return Prescription::factory()->sos()->create([
        'resident_id' => $f['resident']->id, 'medication_id' => $med->id, 'author_id' => $f['user']->id,
        'dose_quantity' => $quantity, 'start_date' => $day, 'end_date' => null, 'status' => 'active',
    ]);
}

function administeredDose(Prescription $p, Carbon $at, User $user): void
{
    MedicationSchedule::factory()->create([
        'prescription_id' => $p->id, 'resident_id' => $p->resident_id, 'medication_id' => $p->medication_id,
        'dose_quantity' => $p->dose_quantity, 'scheduled_at' => $at, 'status' => 'administered',
        'administered_at' => $at, 'administered_by' => $user->id, 'notes' => null,
    ]);
}

/** @return array<string, string> local "H:i" => status, in time order */
function doses(Prescription $p): array
{
    return MedicationSchedule::query()->where('prescription_id', $p->id)->orderBy('scheduled_at')->get()
        ->mapWithKeys(fn (MedicationSchedule $s) => [$s->scheduled_at->copy()->setTimezone(zone())->format('H:i') => $s->status->value])
        ->all();
}

function openDosesFrom(Resident $resident, Carbon $from): int
{
    return MedicationSchedule::query()->where('resident_id', $resident->id)
        ->whereIn('status', [MedicationScheduleStatus::Pending->value, MedicationScheduleStatus::Late->value])
        ->where('scheduled_at', '>=', $from)
        ->count();
}

function exitActor(array $f, Carbon $exitAt, Carbon $now): array
{
    return ['actor' => 'A exit', 'scenario' => 'resident_exit', 'args' => [
        'user_id' => $f['user']->id, 'resident_id' => $f['resident']->id,
        'discharged_at' => $exitAt->toIso8601ZuluString(), 'now' => $now->toIso8601ZuluString(),
    ]];
}

/** Order 1: A holds, B waits. Order 2: B holds, A waits. */
function ordered(int $order, array $a, array $b): array
{
    return $order === 1 ? [$a, $b] : [$b, $a];
}

function orderText(int $order, string $a, string $b): string
{
    return $order === 1 ? "order 1, {$a} holds and {$b} waits" : "order 2, {$b} holds and {$a} waits";
}

// ---------------------------------------------------------------------------
// TASK-765 fixtures
// ---------------------------------------------------------------------------

function closingFixtures(): array
{
    $target = Facility::factory()->create();
    $origin = Facility::factory()->create();
    $admin = User::factory()->withRole('admin')->create(['facility_id' => $origin->id]);
    $position = EmployeePosition::factory()->create();

    return compact('target', 'origin', 'admin', 'position');
}

/**
 * Each link: how to set it up, what the operation sends, whether it left an
 * active record in the target facility, and whether the previous state was
 * kept when it was refused.
 *
 * @return array<string, array{label: string, setup: Closure}>
 */
function closingLinks(): array
{
    $unique = fn () => bin2hex(random_bytes(4));

    return [
        '6a' => ['label' => 'resident create', 'setup' => function (array $fx) use ($unique) {
            $cpf = (string) random_int(10_000_000_000, 99_999_999_999);
            $data = Resident::factory()->raw([
                'facility_id' => $fx['target']->id, 'status' => 'active', 'cpf' => $cpf,
                'admission_date' => '2025-01-01', 'discharge_date' => null, 'name' => 'Concurrency '.$unique(),
            ]);

            return [
                'scenario' => 'create_resident', 'args' => ['data' => $data],
                'linked' => fn () => Resident::where('cpf', $cpf)->where('facility_id', $fx['target']->id)->where('status', 'active')->exists(),
                'kept' => fn () => ! Resident::where('cpf', $cpf)->exists(),
            ];
        }],
        '6b' => ['label' => 'resident reactivation', 'setup' => function (array $fx) {
            $resident = Resident::factory()->create([
                'facility_id' => $fx['target']->id, 'status' => 'discharged', 'admission_date' => '2025-01-01',
                'discharge_date' => '2026-01-10', 'discharged_at' => '2026-01-10 15:00:00',
            ]);

            return [
                'scenario' => 'update_resident', 'args' => ['user_id' => $fx['admin']->id, 'resident_id' => $resident->id, 'data' => ['status' => 'active']],
                'linked' => fn () => $resident->fresh()->status->value === 'active',
                'kept' => fn () => $resident->fresh()->status->value === 'discharged',
            ];
        }],
        '7a' => ['label' => 'employee create', 'setup' => function (array $fx) use ($unique) {
            $email = 'employee-'.$unique().'@concurrency.test';

            return [
                'scenario' => 'create_employee', 'args' => ['user_id' => $fx['admin']->id, 'data' => [
                    'name' => 'Concurrency Employee', 'email' => $email, 'cpf' => (string) random_int(10_000_000_000, 99_999_999_999),
                    'birth_date' => '1990-05-10', 'position_id' => $fx['position']->id, 'status' => 'active',
                    'facility_id' => $fx['target']->id, 'access_enabled' => false,
                ]],
                'linked' => fn () => Employee::where('email', $email)->where('facility_id', $fx['target']->id)->where('status', 'active')->exists(),
                'kept' => fn () => ! Employee::where('email', $email)->exists(),
            ];
        }],
        '7b' => ['label' => 'employee reactivation', 'setup' => function (array $fx) {
            $employee = Employee::factory()->create(['facility_id' => $fx['target']->id, 'status' => 'inactive', 'position_id' => $fx['position']->id]);

            return [
                'scenario' => 'update_employee', 'args' => ['user_id' => $fx['admin']->id, 'employee_id' => $employee->id, 'data' => ['status' => 'active']],
                // The update locks the record before the facility, and the
                // closing's locking read of the facility's employees covers it.
                'waits_while_closing' => ['table' => 'employees', 'id' => $employee->id],
                'linked' => fn () => $employee->fresh()->status->value === 'active',
                'kept' => fn () => $employee->fresh()->status->value === 'inactive',
            ];
        }],
        '7c' => ['label' => 'user create', 'setup' => function (array $fx) use ($unique) {
            $email = 'user-'.$unique().'@concurrency.test';

            return [
                'scenario' => 'create_user', 'args' => ['user_id' => $fx['admin']->id, 'data' => [
                    'name' => 'Concurrency User', 'email' => $email, 'password' => 'secret-password-1',
                    'facility_id' => $fx['target']->id, 'status' => 'active', 'role' => 'nurse',
                ]],
                'linked' => fn () => User::where('email', $email)->where('facility_id', $fx['target']->id)->where('status', 'active')->exists(),
                'kept' => fn () => ! User::where('email', $email)->exists(),
            ];
        }],
        '7d' => ['label' => 'user reactivation', 'setup' => function (array $fx) {
            $user = User::factory()->inactive()->withRole('nurse')->create(['facility_id' => $fx['target']->id]);

            return [
                'scenario' => 'update_user', 'args' => ['user_id' => $fx['admin']->id, 'target_id' => $user->id, 'data' => ['status' => 'active']],
                // Same as the employee: the record lock comes first.
                'waits_while_closing' => ['table' => 'users', 'id' => $user->id],
                'linked' => fn () => $user->fresh()->status->value === 'active',
                'kept' => fn () => $user->fresh()->status->value === 'inactive',
            ];
        }],
        '8a' => ['label' => 'user move', 'setup' => function (array $fx) {
            $user = User::factory()->withRole('nurse')->create(['facility_id' => $fx['origin']->id, 'status' => 'active']);

            return [
                'scenario' => 'update_user', 'args' => ['user_id' => $fx['admin']->id, 'target_id' => $user->id, 'data' => ['facility_id' => $fx['target']->id]],
                'linked' => fn () => $user->fresh()->facility_id === $fx['target']->id,
                'kept' => fn () => $user->fresh()->facility_id === $fx['origin']->id,
            ];
        }],
        '8b' => ['label' => 'employee move', 'setup' => function (array $fx) {
            $employee = Employee::factory()->create(['facility_id' => $fx['origin']->id, 'status' => 'active', 'position_id' => $fx['position']->id]);

            return [
                'scenario' => 'update_employee', 'args' => ['user_id' => $fx['admin']->id, 'employee_id' => $employee->id, 'data' => ['facility_id' => $fx['target']->id]],
                'linked' => fn () => $employee->fresh()->facility_id === $fx['target']->id,
                'kept' => fn () => $employee->fresh()->facility_id === $fx['origin']->id,
            ];
        }],
    ];
}

// ===========================================================================
echo 'Preparing scratch database '.getenv('CONCURRENCY_DB_DATABASE')."...\n";
Artisan::call('migrate:fresh', ['--force' => true]);
$app->make(PermissionSeeder::class)->run();

echo "\nServer\n";
echo '  version: '.variable(['VERSION()'])."\n";
echo '  global isolation: '.variable(['@@GLOBAL.tx_isolation', '@@GLOBAL.transaction_isolation'])."\n";
echo '  innodb_snapshot_isolation: '.(variable(['@@innodb_snapshot_isolation']) ?? 'n/a')."\n";
echo '  innodb_lock_wait_timeout: '.variable(['@@innodb_lock_wait_timeout'])."s\n";
echo '  lock-wait views readable: '.(lockWaits(0) === null ? 'NO (no PROCESS privilege: waits are taken from PROCESSLIST)' : 'yes')."\n";
echo '  system time zone: '.zone()."\n";

// ===========================================================================
// S1-S5: medication unit coordination (TASK before 770, kept as is)
// ===========================================================================

/**
 * Hold the medication lock here, start the child, prove it is stuck behind the
 * lock, run $whileLocked in the same transaction, then let the child continue.
 */
function withHeldLock(Medication $medication, string $scenario, array $args, Closure $whileLocked): array
{
    global $app;

    $child = null;
    $ranPastLock = false;

    $app->make(MedicationLockCoordinator::class)->withMedications([$medication->id], function () use (&$child, &$ranPastLock, $scenario, $args, $whileLocked) {
        $child = spawn($scenario, $args);

        if (ready($child) === null) {
            throw new RuntimeException('child did not become ready');
        }

        // While we hold the lock the child must NOT be able to finish.
        $early = readChildLine($child, BLOCK_PROBE_SECONDS);
        if ($early !== null) {
            $ranPastLock = true;
            $child['early'] = $early;
        }

        $whileLocked();
    });

    if ($ranPastLock) {
        closeChild($child);

        return ['status' => 'error', 'class' => 'LockNotEffective', 'message' => 'child finished while the medication lock was held: '.($child['early'] ?? '')];
    }

    return finish($child);
}

function fixtures(): array
{
    $facility = Facility::factory()->create();
    $user = User::factory()->withRole('nurse')->create(['facility_id' => $facility->id]);
    $resident = Resident::factory()->create(['facility_id' => $facility->id]);
    $ml = Medication::factory()->create(['facility_id' => $facility->id, 'stock_unit' => 'ml']);
    $other = Medication::factory()->create(['facility_id' => $facility->id, 'stock_unit' => 'tablet']);

    return compact('facility', 'user', 'resident', 'ml', 'other');
}

echo "\nS1 unit change vs prescription create\n";
$f = fixtures();
$result = withHeldLock($f['ml'], 'create_prescription', [
    'user_id' => $f['user']->id, 'resident_id' => $f['resident']->id, 'medication_id' => $f['ml']->id, 'expected_unit' => 'ml',
], function () use ($f) {
    app(MedicationWriteService::class)->update($f['ml'], ['stock_unit' => 'bottle'], $f['user']);
});
check('child waited behind the lock', ($result['class'] ?? '') !== 'LockNotEffective', $result['message'] ?? '');
check('prescription create is refused (stock unit changed)', ($result['class'] ?? '') === 'StockUnitChanged', json_encode($result));
check('no prescription was written', Prescription::count() === 0);
check('unit is the new one', $f['ml']->fresh()->stock_unit === 'bottle');

echo "S2 prescription create vs unit change\n";
$f = fixtures();
$result = withHeldLock($f['ml'], 'change_unit', [
    'user_id' => $f['user']->id, 'medication_id' => $f['ml']->id, 'new_unit' => 'bottle',
], function () use ($f) {
    app(PrescriptionWriteService::class)->create($f['resident'], [
        'medication_id' => $f['ml']->id, 'dosage' => '15ml', 'dose_quantity' => 15, 'expected_stock_unit' => 'ml',
        'route' => 'oral', 'frequency_type' => 'sos', 'start_date' => now()->toDateString(),
    ], $f['user']);
});
check('child waited behind the lock', ($result['class'] ?? '') !== 'LockNotEffective', $result['message'] ?? '');
check('unit change is refused (quantity in place)', ($result['class'] ?? '') === 'StockUnitChangeBlocked', json_encode($result));
check('unit is still ml', $f['ml']->fresh()->stock_unit === 'ml');
check('the prescription with its quantity exists', Prescription::where('medication_id', $f['ml']->id)->whereNotNull('dose_quantity')->count() === 1);

echo "S3 unit change vs prescription edit\n";
$f = fixtures();
$p = Prescription::factory()->sos()->create([
    'resident_id' => $f['resident']->id, 'medication_id' => $f['ml']->id, 'dose_quantity' => null, 'status' => 'active',
]);
$result = withHeldLock($f['ml'], 'update_prescription', [
    'user_id' => $f['user']->id, 'prescription_id' => $p->id, 'dose_quantity' => 20, 'expected_unit' => 'ml',
], function () use ($f) {
    app(MedicationWriteService::class)->update($f['ml'], ['stock_unit' => 'bottle'], $f['user']);
});
check('child waited behind the lock', ($result['class'] ?? '') !== 'LockNotEffective', $result['message'] ?? '');
check('prescription edit is refused (stock unit changed)', ($result['class'] ?? '') === 'StockUnitChanged', json_encode($result));
check('quantity was not written in the wrong unit', $p->fresh()->dose_quantity === null);

echo "S4 control: matching unit succeeds after the lock is released\n";
$f = fixtures();
$result = withHeldLock($f['ml'], 'create_prescription', [
    'user_id' => $f['user']->id, 'resident_id' => $f['resident']->id, 'medication_id' => $f['ml']->id, 'expected_unit' => 'ml',
], function () {});
check('child waited behind the lock', ($result['class'] ?? '') !== 'LockNotEffective', $result['message'] ?? '');
check('prescription create succeeds', ($result['status'] ?? '') === 'ok', json_encode($result));
check('prescription stored with its quantity', Prescription::where('medication_id', $f['ml']->id)->where('dose_quantity', 15)->count() === 1);

echo 'S5 opposite medication swaps x'.DEADLOCK_ROUNDS."\n";
$f = fixtures();
[$low, $high] = $f['ml']->id < $f['other']->id ? [$f['ml'], $f['other']] : [$f['other'], $f['ml']];
$p1 = Prescription::factory()->sos()->create(['resident_id' => $f['resident']->id, 'medication_id' => $low->id, 'dose_quantity' => null, 'status' => 'active']);
$p2 = Prescription::factory()->sos()->create(['resident_id' => $f['resident']->id, 'medication_id' => $high->id, 'dose_quantity' => null, 'status' => 'active']);
$bad = 0;
for ($round = 0; $round < DEADLOCK_ROUNDS; $round++) {
    DB::table('prescriptions')->where('id', $p1->id)->update(['medication_id' => $low->id]);
    DB::table('prescriptions')->where('id', $p2->id)->update(['medication_id' => $high->id]);

    $a = spawn('swap_medication', ['user_id' => $f['user']->id, 'prescription_id' => $p1->id, 'to_medication_id' => $high->id, 'wait_for_go' => true]);
    $b = spawn('swap_medication', ['user_id' => $f['user']->id, 'prescription_id' => $p2->id, 'to_medication_id' => $low->id, 'wait_for_go' => true]);
    ready($a);
    ready($b);
    send($a, 'GO');
    send($b, 'GO');

    $ra = finish($a);
    $rb = finish($b);
    foreach ([$ra, $rb] as $r) {
        if (($r['status'] ?? '') !== 'ok' || ($r['rollbacks'] ?? 1) !== 0) {
            $bad++;
            echo '    round '.($round + 1).': '.json_encode($r)."\n";
        }
    }
}
check('no round failed, deadlocked or needed a retry', $bad === 0, "{$bad} bad outcomes");

// ===========================================================================
// TASK-770: resident exit (A) against the writes that add doses (B)
// ===========================================================================

echo "\n=== TASK-770: resident exit ===\n";

// 1. Exit x daily generation. The exit is at 12:00; an administered 18:00 dose
//    already exists. Generation creates 00:00, 06:00 and 12:00.
foreach ([1, 2] as $order) {
    $day = nextDay();
    $now = at($day, '01:00');
    $exitAt = at($day, '12:00');
    $f = exitFixtures();
    $p = fixedPrescription($f, $day);
    administeredDose($p, at($day, '18:00'), $f['user']);

    beginRound("770-1 order {$order}", 'exit x generation ('.orderText($order, 'exit', 'generation').", day {$day})");
    $generation = ['actor' => 'B generation', 'scenario' => 'generate_schedule', 'args' => ['date' => $day, 'now' => $now->toIso8601ZuluString()]];
    [$holder, $waiter] = ordered($order, exitActor($f, $exitAt, $now), $generation);
    $r = race($holder, $waiter, ['table' => 'medications', 'id' => $f['med']->id]);

    check('exit succeeded', (($order === 1 ? $r['holder'] : $r['waiter'])['status'] ?? '') === 'ok');
    check('generation succeeded', (($order === 1 ? $r['waiter'] : $r['holder'])['status'] ?? '') === 'ok');
    check('prescription is closed', $p->fresh()->status->value === 'closed');
    $expected = $order === 1
        ? ['18:00' => 'administered']
        : ['00:00' => 'pending', '06:00' => 'pending', '12:00' => 'cancelled', '18:00' => 'administered'];
    check('doses: '.json_encode($expected), doses($p) === $expected, json_encode(doses($p)));
    check('no pending or late dose from the exit on', openDosesFrom($f['resident'], $exitAt) === 0);
    endRound();
}

// 2. Exit x dose sync, through a prescription edit and through a medication
//    status change. Clock at 01:00: the sync creates 06:00 and 12:00 (18:00 is
//    administered already, 00:00 is past).
foreach (['prescription edit', 'medication edit'] as $variant) {
    foreach ([1, 2] as $order) {
        $day = nextDay();
        $now = at($day, '01:00');
        $exitAt = at($day, '12:00');
        $f = exitFixtures($variant === 'medication edit' ? ['status' => 'discontinued'] : []);
        $p = fixedPrescription($f, $day);
        administeredDose($p, at($day, '18:00'), $f['user']);

        beginRound("770-2 {$variant} order {$order}", "exit x sync by {$variant} (".orderText($order, 'exit', 'sync').", day {$day})");
        $sync = $variant === 'prescription edit'
            ? ['actor' => 'B sync', 'scenario' => 'edit_prescription', 'args' => ['user_id' => $f['user']->id, 'prescription_id' => $p->id, 'dosage' => '2 comprimidos', 'now' => $now->toIso8601ZuluString()]]
            : ['actor' => 'B sync', 'scenario' => 'edit_medication_status', 'args' => ['user_id' => $f['user']->id, 'medication_id' => $f['med']->id, 'medication_status' => 'active', 'now' => $now->toIso8601ZuluString()]];
        [$holder, $waiter] = ordered($order, exitActor($f, $exitAt, $now), $sync);
        $r = race($holder, $waiter, ['table' => 'medications', 'id' => $f['med']->id]);

        check('both operations succeeded', ($r['holder']['status'] ?? '') === 'ok' && ($r['waiter']['status'] ?? '') === 'ok');
        check('prescription is closed', $p->fresh()->status->value === 'closed');
        $expected = $order === 1
            ? ['18:00' => 'administered']
            : ['06:00' => 'pending', '12:00' => 'cancelled', '18:00' => 'administered'];
        check('doses: '.json_encode($expected), doses($p) === $expected, json_encode(doses($p)));
        check('no pending or late dose from the exit on', openDosesFrom($f['resident'], $exitAt) === 0);
        endRound();
    }
}

// 3. Exit x SOS administration: one dose of 2 tablets, stock 100.
foreach ([1, 2] as $order) {
    $day = nextDay();
    $now = at($day, '09:00');
    $f = exitFixtures();
    $p = sosPrescription($f, $day, $f['med']);

    beginRound("770-3 order {$order}", 'exit x SOS administration ('.orderText($order, 'exit', 'SOS').", day {$day})");
    $prn = ['actor' => 'B SOS', 'scenario' => 'administer_prn', 'args' => ['user_id' => $f['user']->id, 'prescription_id' => $p->id, 'now' => $now->toIso8601ZuluString()]];
    [$holder, $waiter] = ordered($order, exitActor($f, $now, $now), $prn);
    $r = race($holder, $waiter, ['table' => 'medications', 'id' => $f['med']->id]);

    $stock = (float) $f['med']->fresh()->stock_quantity;
    $administered = MedicationSchedule::where('prescription_id', $p->id)->where('status', 'administered')->count();
    check('prescription is closed', $p->fresh()->status->value === 'closed');
    if ($order === 1) {
        check('exit succeeded', ($r['holder']['status'] ?? '') === 'ok');
        check('SOS refused with PrnNotAllowed', ($r['waiter']['class'] ?? '') === 'PrnNotAllowed', json_encode($r['waiter']));
        check('no dose created', MedicationSchedule::where('prescription_id', $p->id)->count() === 0);
        check('stock intact (100)', $stock === 100.0, (string) $stock);
    } else {
        check('both operations succeeded', ($r['holder']['status'] ?? '') === 'ok' && ($r['waiter']['status'] ?? '') === 'ok');
        check('one administered dose', $administered === 1 && MedicationSchedule::where('prescription_id', $p->id)->count() === 1, (string) $administered);
        check('stock reduced by one quantity (98)', $stock === 98.0, (string) $stock);
    }
    endRound();
}

// 4. Exit x prescription create with a medication already in the exit's set.
foreach ([1, 2] as $order) {
    $day = nextDay();
    $now = at($day, '09:00');
    $f = exitFixtures(['stock_unit' => 'ml']);
    $p1 = sosPrescription($f, $day, $f['med']);

    beginRound("770-4 order {$order}", 'exit x prescription create, same medication ('.orderText($order, 'exit', 'create').", day {$day})");
    $create = ['actor' => 'B create', 'scenario' => 'create_prescription', 'args' => [
        'user_id' => $f['user']->id, 'resident_id' => $f['resident']->id, 'medication_id' => $f['med']->id,
        'expected_unit' => 'ml', 'start_date' => $day, 'now' => $now->toIso8601ZuluString(),
    ]];
    [$holder, $waiter] = ordered($order, exitActor($f, $now, $now), $create);
    $r = race($holder, $waiter, ['table' => 'medications', 'id' => $f['med']->id]);

    $prescriptions = Prescription::where('resident_id', $f['resident']->id)->get();
    if ($order === 1) {
        check('exit succeeded', ($r['holder']['status'] ?? '') === 'ok');
        check('create refused with RESIDENT_DISCHARGED', ($r['waiter']['code'] ?? '') === 'RESIDENT_DISCHARGED', json_encode($r['waiter']));
        check('no new prescription', $prescriptions->count() === 1);
    } else {
        check('both operations succeeded', ($r['holder']['status'] ?? '') === 'ok' && ($r['waiter']['status'] ?? '') === 'ok');
        check('the exit closed both prescriptions', $prescriptions->count() === 2 && $prescriptions->every(fn ($p) => $p->status->value === 'closed'), $prescriptions->pluck('status')->toJson());
    }
    check('the first prescription is closed', $p1->fresh()->status->value === 'closed');
    endRound();
}

// 5. Restart: a prescription with another medication is committed between the
//    exit's discovery and its locks.
$day = nextDay();
$now = at($day, '09:00');
$f = exitFixtures();
$second = Medication::factory()->create(['facility_id' => $f['facility']->id, 'stock_unit' => 'ml', 'status' => 'active']);
$p1 = sosPrescription($f, $day, $f['med']);

beginRound('770-5', "exit restarts after a prescription with another medication (day {$day})");
$exit = spawn('resident_exit', [...exitActor($f, $now, $now)['args'], 'role' => 'solo', 'pause_after_discovery' => true]);
$exitSession = ready($exit);
send($exit, 'GO');
$discovered = readChildLine($exit, CHILD_TIMEOUT_SECONDS);
echo "  exit (session {$exitSession['connection']}) paused after: {$discovered}\n";
check('first discovery holds only the first medication', $discovered === 'DISCOVERED '.json_encode([$f['med']->id]), (string) $discovered);

$create = spawn('create_prescription', [
    'user_id' => $f['user']->id, 'resident_id' => $f['resident']->id, 'medication_id' => $second->id,
    'expected_unit' => 'ml', 'start_date' => $day, 'now' => $now->toIso8601ZuluString(), 'role' => 'solo',
]);
ready($create);
send($create, 'GO');
$created = finish($create);
echo '  create committed: '.json_encode($created)."\n";
check('prescription with the second medication committed', ($created['status'] ?? '') === 'ok', json_encode($created));

send($exit, 'GO');
$exited = finish($exit);
echo '  exit result: '.json_encode($exited)."\n";
$expectedDiscoveries = [[$f['med']->id], collect([$f['med']->id, $second->id])->sort()->values()->all()];
check('exit succeeded', ($exited['status'] ?? '') === 'ok', json_encode($exited));
check('the attempt with the old set rolled back', ($exited['rollbacks'] ?? 0) >= 1, json_encode($exited['rollbacks'] ?? null));
check('the new discovery includes the second medication', ($exited['discoveries'] ?? null) === $expectedDiscoveries, json_encode($exited['discoveries'] ?? null));
$prescriptions = Prescription::where('resident_id', $f['resident']->id)->get();
check('both prescriptions are closed', $prescriptions->count() === 2 && $prescriptions->every(fn ($p) => $p->status->value === 'closed'), $prescriptions->pluck('status')->toJson());
endRound();

// ===========================================================================
// TASK-765: facility closing (A) against the writes that link records (B)
// ===========================================================================

echo "\n=== TASK-765: facility closing ===\n";

// 6-8. A link that leaves the facility in use.
foreach (closingLinks() as $key => $link) {
    foreach ([1, 2] as $order) {
        $fx = closingFixtures();
        $spec = ($link['setup'])($fx);

        beginRound("765-{$key} order {$order}", "closing x {$link['label']} (".orderText($order, 'closing', $link['label']).')');
        $closing = ['actor' => 'A closing', 'scenario' => 'close_facility', 'args' => ['facility_id' => $fx['target']->id]];
        $write = ['actor' => "B {$link['label']}", 'scenario' => $spec['scenario'], 'args' => $spec['args']];
        [$holder, $waiter] = ordered($order, $closing, $write);
        $r = race($holder, $waiter, $order === 1 && isset($spec['waits_while_closing'])
            ? $spec['waits_while_closing']
            : ['table' => 'facilities', 'id' => $fx['target']->id]);

        $closedAt = $fx['target']->fresh()->closed_at;
        if ($order === 1) {
            check('closing succeeded', ($r['holder']['status'] ?? '') === 'ok', json_encode($r['holder']));
            check('facility is closed', $closedAt !== null);
            check("{$link['label']} refused: facility closed", ($r['waiter']['class'] ?? '') === 'ValidationException' && isset($r['waiter']['errors']['facility_id']), json_encode($r['waiter']));
            check('no new active link and the previous state was kept', ($spec['kept'])() && ! ($spec['linked'])());
        } else {
            check("{$link['label']} succeeded", ($r['holder']['status'] ?? '') === 'ok', json_encode($r['holder']));
            check('the active link was written', ($spec['linked'])());
            check('closing refused with FACILITY_IN_USE', ($r['waiter']['code'] ?? '') === 'FACILITY_IN_USE', json_encode($r['waiter']));
            check('facility is still open', $closedAt === null);
        }
        endRound();
    }
}

// 9. Wings do not keep a facility in use.
$wingOps = [
    'create' => function (array $fx) {
        $name = 'Concurrency wing '.bin2hex(random_bytes(4));

        return [
            'scenario' => 'create_wing',
            'args' => ['data' => ['facility_id' => $fx['target']->id, 'name' => $name, 'type' => 'wing', 'status' => 'active']],
            'linked' => fn () => Wing::where('name', $name)->where('facility_id', $fx['target']->id)->exists(),
            'kept' => fn () => ! Wing::where('name', $name)->exists(),
            'refusal' => 'ValidationException',
        ];
    },
    'link' => function (array $fx) {
        $wing = Wing::factory()->create(['facility_id' => null, 'status' => 'active']);

        return [
            'scenario' => 'attach_wing',
            'args' => ['facility_id' => $fx['target']->id, 'wing_id' => $wing->id],
            'linked' => fn () => $wing->fresh()->facility_id === $fx['target']->id,
            'kept' => fn () => $wing->fresh()->facility_id === null,
            'refusal' => 'ModelNotFoundException',
        ];
    },
];
foreach ($wingOps as $label => $setup) {
    foreach ([1, 2] as $order) {
        $fx = closingFixtures();
        $spec = $setup($fx);

        beginRound("765-9 wing {$label} order {$order}", "closing x wing {$label} (".orderText($order, 'closing', "wing {$label}").')');
        $closing = ['actor' => 'A closing', 'scenario' => 'close_facility', 'args' => ['facility_id' => $fx['target']->id]];
        $write = ['actor' => "B wing {$label}", 'scenario' => $spec['scenario'], 'args' => $spec['args']];
        [$holder, $waiter] = ordered($order, $closing, $write);
        $r = race($holder, $waiter, ['table' => 'facilities', 'id' => $fx['target']->id]);

        check('closing succeeded', (($order === 1 ? $r['holder'] : $r['waiter'])['status'] ?? '') === 'ok');
        check('facility is closed', $fx['target']->fresh()->closed_at !== null);
        if ($order === 1) {
            check("wing {$label} refused", ($r['waiter']['class'] ?? '') === $spec['refusal'], json_encode($r['waiter']));
            check('the wing kept its previous state', ($spec['kept'])());
        } else {
            check("wing {$label} succeeded", ($r['holder']['status'] ?? '') === 'ok', json_encode($r['holder']));
            check('the wing stays linked to the closed facility', ($spec['linked'])());
        }
        endRound();
    }
}

// ===========================================================================

echo "\nSummary\n";
$inconclusive = 0;
foreach ($rounds as $label => $round) {
    $status = $round['failed'] ? 'FAIL' : ($round['inconclusive'] !== null ? 'INCONCLUSIVE' : 'PASS');
    $inconclusive += $status === 'INCONCLUSIVE' ? 1 : 0;
    $note = $round['inconclusive'] ?? ($round['evidence'] !== null ? "wait seen in {$round['evidence']}" : null);
    echo sprintf("  %-38s %s%s\n", $label, $status, $note !== null ? " ({$note})" : '');
}

if ($failures !== []) {
    echo "\nFAILED: ".implode('; ', $failures)."\n";
    exit(1);
}

echo $inconclusive === 0 ? "\nAll concurrency checks passed.\n" : "\nNo check failed, but {$inconclusive} round(s) are inconclusive.\n";
exit($inconclusive === 0 ? 0 : 3);
