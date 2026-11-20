<?php

/**
 * MySQL concurrency harness for the medication unit/prescription coordination.
 *
 *   docker compose exec -e CONCURRENCY_DB_DATABASE=repouso_care_concurrency api \
 *       php tests/Concurrency/run.php
 *
 * It runs `migrate:fresh` on the scratch database only (bootstrap.php refuses
 * any other). Each scenario holds the medication row lock in this process while
 * a second PHP process attempts the conflicting write, so the interleaving is
 * forced by the lock, not by timing: this process releases the lock only after
 * the child printed READY and then stayed blocked.
 *
 * Limits (state them in the PR): the "child is blocked" check waits up to
 * BLOCK_PROBE_SECONDS for the child to finish; a child that is merely slow would
 * pass that check, so it asserts the lock is effective but does not prove it by
 * itself. The deadlock rounds are probabilistic (both children are released
 * together; the interleaving is up to the scheduler).
 */

use App\Models\Facility;
use App\Models\Medication;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\User;
use App\Services\MedicationLockCoordinator;
use App\Services\MedicationWriteService;
use App\Services\PrescriptionWriteService;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

require __DIR__.'/bootstrap.php';

const BLOCK_PROBE_SECONDS = 2;
const DEADLOCK_ROUNDS = 15;
const CHILD_TIMEOUT_SECONDS = 60;

$app = concurrency_boot();
$failures = [];

function check(string $name, bool $ok, string $detail = ''): void
{
    global $failures;
    echo ($ok ? '  PASS  ' : '  FAIL  ').$name.($ok || $detail === '' ? '' : " -> {$detail}")."\n";
    if (! $ok) {
        $failures[] = $name;
    }
}

function spawn(string $scenario, array $args): array
{
    $root = dirname(__DIR__, 2);
    $process = proc_open(
        [PHP_BINARY, 'tests/Concurrency/child.php', $scenario, json_encode($args)],
        [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
        $pipes,
        $root,
        array_merge(getenv(), ['CONCURRENCY_DB_DATABASE' => getenv('CONCURRENCY_DB_DATABASE')]),
    );

    return ['process' => $process, 'stdin' => $pipes[0], 'stdout' => $pipes[1], 'stderr' => $pipes[2]];
}

function readChildLine(array $child, int $timeoutSeconds): ?string
{
    $read = [$child['stdout']];
    $write = $except = null;

    if (stream_select($read, $write, $except, $timeoutSeconds) === 1) {
        $line = fgets($child['stdout']);

        return $line === false ? null : trim($line);
    }

    return null;
}

function finish(array $child): array
{
    $line = readChildLine($child, CHILD_TIMEOUT_SECONDS);
    $stderr = stream_get_contents($child['stderr']);
    fclose($child['stdin']);
    proc_close($child['process']);

    $decoded = $line !== null ? json_decode($line, true) : null;

    return $decoded ?? ['status' => 'error', 'class' => 'NoResult', 'message' => trim($stderr) ?: 'child produced no result'];
}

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

        if (readChildLine($child, 30) !== 'READY') {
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
        return ['status' => 'error', 'class' => 'LockNotEffective', 'message' => 'child finished while the medication lock was held: '.($child['early'] ?? '')];
    }

    return finish($child);
}

function fixtures(): array
{
    // Explicit zip: FacilityFactory's fake()->postcode() can exceed the 9-char column on MySQL.
    $facility = Facility::factory()->create(['zip' => '12345-678']);
    $user = User::factory()->withRole('nurse')->create(['facility_id' => $facility->id]);
    $resident = Resident::factory()->create(['facility_id' => $facility->id]);
    $ml = Medication::factory()->create(['facility_id' => $facility->id, 'stock_unit' => 'ml']);
    $other = Medication::factory()->create(['facility_id' => $facility->id, 'stock_unit' => 'tablet']);

    return compact('facility', 'user', 'resident', 'ml', 'other');
}

echo 'Preparing scratch database '.getenv('CONCURRENCY_DB_DATABASE')."...\n";
Artisan::call('migrate:fresh', ['--force' => true]);
$app->make(PermissionSeeder::class)->run();

// --- S1: unit change commits while a prescription create (unit 'ml') waits ---
echo "S1 unit change vs prescription create\n";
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

// --- S2: prescription with a quantity commits while a unit change waits ---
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

// --- S3: unit change commits while a prescription EDIT (unit 'ml') waits ---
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

// --- S4: control, no conflicting change: the waiting write succeeds afterwards ---
echo "S4 control: matching unit succeeds after the lock is released\n";
$f = fixtures();
$result = withHeldLock($f['ml'], 'create_prescription', [
    'user_id' => $f['user']->id, 'resident_id' => $f['resident']->id, 'medication_id' => $f['ml']->id, 'expected_unit' => 'ml',
], function () {});
check('child waited behind the lock', ($result['class'] ?? '') !== 'LockNotEffective', $result['message'] ?? '');
check('prescription create succeeds', ($result['status'] ?? '') === 'ok', json_encode($result));
check('prescription stored with its quantity', Prescription::where('medication_id', $f['ml']->id)->where('dose_quantity', 15)->count() === 1);

// --- S5: opposite medication swaps must not deadlock (ascending lock order) ---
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
    readChildLine($a, 30);
    readChildLine($b, 30);
    fwrite($a['stdin'], "GO\n");
    fwrite($b['stdin'], "GO\n");
    fflush($a['stdin']);
    fflush($b['stdin']);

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

echo count($failures) === 0 ? "\nAll concurrency checks passed.\n" : "\nFAILED: ".implode('; ', $failures)."\n";
exit(count($failures) === 0 ? 0 : 1);
