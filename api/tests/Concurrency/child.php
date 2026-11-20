<?php

/**
 * One concurrent actor of the harness. Prints READY once the application is
 * booted and right before the guarded write, then one JSON line with the
 * outcome: {"status":"ok"} or {"status":"error","class":...,"rollbacks":N}.
 *
 * Usage: php tests/Concurrency/child.php <scenario> '<json args>'
 */

use App\Models\Medication;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\User;
use App\Services\MedicationWriteService;
use App\Services\PrescriptionWriteService;
use Illuminate\Database\Events\TransactionRolledBack;
use Illuminate\Support\Facades\Event;

require __DIR__.'/bootstrap.php';

$app = concurrency_boot();

[$script, $scenario, $json] = $argv + [null, null, '{}'];
$args = json_decode($json, true) ?: [];

$rollbacks = 0;
Event::listen(TransactionRolledBack::class, function () use (&$rollbacks) {
    $rollbacks++;
});

fwrite(STDOUT, "READY\n");
fflush(STDOUT);

if (($args['wait_for_go'] ?? false) === true) {
    fgets(STDIN);
}

try {
    $user = User::findOrFail($args['user_id']);

    match ($scenario) {
        'create_prescription' => $app->make(PrescriptionWriteService::class)->create(
            Resident::findOrFail($args['resident_id']),
            [
                'medication_id' => $args['medication_id'],
                'dosage' => '15ml',
                'dose_quantity' => $args['dose_quantity'] ?? 15,
                'expected_stock_unit' => $args['expected_unit'],
                'route' => 'oral',
                'frequency_type' => 'sos',
                'start_date' => now()->toDateString(),
            ],
            $user,
        ),
        'update_prescription' => $app->make(PrescriptionWriteService::class)->update(
            Prescription::findOrFail($args['prescription_id']),
            ['dose_quantity' => $args['dose_quantity'], 'expected_stock_unit' => $args['expected_unit']],
            $user,
        ),
        'swap_medication' => $app->make(PrescriptionWriteService::class)->update(
            Prescription::findOrFail($args['prescription_id']),
            ['medication_id' => $args['to_medication_id'], 'dose_quantity' => null],
            $user,
        ),
        'change_unit' => $app->make(MedicationWriteService::class)->update(
            Medication::findOrFail($args['medication_id']),
            ['stock_unit' => $args['new_unit']],
            $user,
        ),
        default => throw new InvalidArgumentException("Unknown scenario {$scenario}"),
    };

    echo json_encode(['status' => 'ok', 'rollbacks' => $rollbacks])."\n";
} catch (Throwable $e) {
    echo json_encode(['status' => 'error', 'class' => class_basename($e), 'message' => $e->getMessage(), 'rollbacks' => $rollbacks])."\n";
}
