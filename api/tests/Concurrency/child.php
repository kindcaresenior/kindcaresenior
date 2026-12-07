<?php

/**
 * One concurrent actor of the harness.
 *
 * Usage: php tests/Concurrency/child.php <scenario> '<json args>'
 *
 * Protocol (one line per message on stdout):
 *
 *   READY {"connection":N,"isolation":"..."}   booted, connected; N is the
 *                                              database thread id
 *   then, with "wait_for_go" or a "role", it waits for a line on stdin.
 *
 *   role "hold": opens an outer transaction, runs the operation inside it and
 *       prints its outcome; the locks the operation took stay held. On the
 *       next stdin line it commits and prints {"committed":true}.
 *   role "wait" / "solo" / none: runs the operation and prints its outcome.
 *
 *   With "pause_after_discovery", the resident exit prints
 *   DISCOVERED [ids] after its first unlocked discovery and waits for a stdin
 *   line before locking (TASK-772 scenario 5).
 *
 * Outcome: {"status":"ok",...} or {"status":"error","class":...,"rollbacks":N}.
 * "now" in the args freezes the application clock (Carbon test now).
 */

use App\Models\Employee;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\Prescription;
use App\Models\Resident;
use App\Models\User;
use App\Services\EmployeeService;
use App\Services\FacilityService;
use App\Services\MedicationAdministrationService;
use App\Services\MedicationLockCoordinator;
use App\Services\MedicationWriteService;
use App\Services\PrescriptionWriteService;
use App\Services\ResidentService;
use App\Services\UserService;
use App\Services\WingService;
use Carbon\Carbon;
use Illuminate\Database\Events\TransactionRolledBack;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Validation\ValidationException;

require __DIR__.'/bootstrap.php';

$app = concurrency_boot();

[$script, $scenario, $json] = $argv + [null, null, '{}'];
$args = json_decode($json, true) ?: [];
$role = $args['role'] ?? null;

function say(string $line): void
{
    fwrite(STDOUT, $line."\n");
    fflush(STDOUT);
}

if (isset($args['now'])) {
    Carbon::setTestNow(Carbon::parse($args['now']));
}

$rollbacks = 0;
Event::listen(TransactionRolledBack::class, function () use (&$rollbacks) {
    $rollbacks++;
});

// Scenario 5: stop the exit between its unlocked discovery and its locks.
$discoveries = [];
if (($args['pause_after_discovery'] ?? false) === true) {
    $coordinator = new class extends MedicationLockCoordinator
    {
        public ?Closure $onDiscovery = null;

        protected function discoverExitMedicationIds(Closure $prescriptions, Closure $schedules): array
        {
            $ids = parent::discoverExitMedicationIds($prescriptions, $schedules);
            ($this->onDiscovery)($ids);

            return $ids;
        }
    };
    $coordinator->onDiscovery = function (array $ids) use (&$discoveries) {
        $ids = array_values(array_unique($ids));
        sort($ids);
        $discoveries[] = $ids;

        if (count($discoveries) === 1) {
            say('DISCOVERED '.json_encode($ids));
            fgets(STDIN);
        }
    };
    $app->instance(MedicationLockCoordinator::class, $coordinator);
}

$pdo = DB::connection()->getPdo();
$isolation = null;
foreach (['@@SESSION.tx_isolation', '@@SESSION.transaction_isolation'] as $variable) {
    try {
        $isolation = $pdo->query("SELECT {$variable}")->fetchColumn();
        break;
    } catch (PDOException) {
        continue;
    }
}
say('READY '.json_encode(['connection' => (int) $pdo->query('SELECT CONNECTION_ID()')->fetchColumn(), 'isolation' => $isolation]));

if ($role !== null || ($args['wait_for_go'] ?? false) === true) {
    fgets(STDIN);
}

$operation = function () use ($app, $scenario, $args) {
    $user = isset($args['user_id']) ? User::findOrFail($args['user_id']) : null;

    return match ($scenario) {
        // Medication unit coordination (S1-S5).
        'create_prescription' => $app->make(PrescriptionWriteService::class)->create(
            Resident::findOrFail($args['resident_id']),
            [
                'medication_id' => $args['medication_id'],
                'dosage' => '15ml',
                'dose_quantity' => $args['dose_quantity'] ?? 15,
                'expected_stock_unit' => $args['expected_unit'],
                'route' => 'oral',
                'frequency_type' => 'sos',
                'start_date' => $args['start_date'] ?? now()->toDateString(),
            ],
            $user,
        )->id,
        'update_prescription' => $app->make(PrescriptionWriteService::class)->update(
            Prescription::findOrFail($args['prescription_id']),
            ['dose_quantity' => $args['dose_quantity'], 'expected_stock_unit' => $args['expected_unit']],
            $user,
        )->id,
        'swap_medication' => $app->make(PrescriptionWriteService::class)->update(
            Prescription::findOrFail($args['prescription_id']),
            ['medication_id' => $args['to_medication_id'], 'dose_quantity' => null],
            $user,
        )->id,
        'change_unit' => $app->make(MedicationWriteService::class)->update(
            Medication::findOrFail($args['medication_id']),
            ['stock_unit' => $args['new_unit']],
            $user,
        )->id,

        // TASK-770: resident exit and the writes it races with.
        'resident_exit' => $app->make(ResidentService::class)->update(
            Resident::findOrFail($args['resident_id']),
            ['status' => $args['status'] ?? 'discharged', 'discharged_at' => $args['discharged_at']],
            $user,
        )->id,
        'generate_schedule' => Artisan::call('medications:generate-schedule', ['--date' => $args['date']]) === 0
            ? trim(Artisan::output())
            : throw new RuntimeException(trim(Artisan::output())),
        'edit_prescription' => $app->make(PrescriptionWriteService::class)->update(
            Prescription::findOrFail($args['prescription_id']),
            ['dosage' => $args['dosage']],
            $user,
        )->id,
        'edit_medication_status' => $app->make(MedicationWriteService::class)->update(
            Medication::findOrFail($args['medication_id']),
            ['status' => $args['medication_status']],
            $user,
        )->id,
        'administer_prn' => $app->make(MedicationAdministrationService::class)->administerPrn(
            Prescription::findOrFail($args['prescription_id']),
            $user,
            null,
        )->id,

        // TASK-765: facility closing and the writes that link records to it.
        'close_facility' => $app->make(FacilityService::class)->close(Facility::findOrFail($args['facility_id']))->id,
        'create_resident' => $app->make(ResidentService::class)->create($args['data'])->id,
        'update_resident' => $app->make(ResidentService::class)->update(Resident::findOrFail($args['resident_id']), $args['data'], $user)->id,
        'create_employee' => $app->make(EmployeeService::class)->create($user, $args['data'])->id,
        'update_employee' => $app->make(EmployeeService::class)->update($user, Employee::findOrFail($args['employee_id']), $args['data'])->id,
        'create_user' => $app->make(UserService::class)->create($user, $args['data'])->id,
        'update_user' => $app->make(UserService::class)->update($user, User::findOrFail($args['target_id']), $args['data'])->id,
        'create_wing' => $app->make(WingService::class)->create($args['data'])->id,
        'attach_wing' => $app->make(FacilityService::class)->update(Facility::findOrFail($args['facility_id']), ['attach_wing_ids' => [$args['wing_id']]])->id,

        default => throw new InvalidArgumentException("Unknown scenario {$scenario}"),
    };
};

$attempt = function () use ($operation, &$rollbacks, &$discoveries): array {
    try {
        $value = $operation();

        return ['status' => 'ok', 'value' => $value, 'rollbacks' => $rollbacks, 'discoveries' => $discoveries];
    } catch (Throwable $e) {
        return array_filter([
            'status' => 'error',
            'class' => class_basename($e),
            'code' => defined(get_class($e).'::CODE') ? $e::CODE : null,
            'message' => $e->getMessage(),
            'errors' => $e instanceof ValidationException ? $e->errors() : null,
            'rollbacks' => $rollbacks,
            'discoveries' => $discoveries,
        ], fn ($value) => $value !== null);
    }
};

if ($role === 'hold') {
    DB::beginTransaction();
    say(json_encode($attempt()));
    fgets(STDIN);
    DB::commit();
    say(json_encode(['committed' => true]));
} else {
    say(json_encode($attempt()));
}
