<?php

use App\Enums\StockMovementType;
use App\Events\RecordAccessed;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationStockMovement;
use App\Models\StorageLocation;
use App\Models\SystemSetting;
use App\Models\User;
use Database\Seeders\PermissionSeeder;
use Illuminate\Support\Facades\Event;

const STOCK_MOVEMENT_REPORT_PATH = '/api/reports/stock-movements';

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    SystemSetting::create(['key' => 'default_timezone', 'value' => 'America/Sao_Paulo']);
    $this->facility = Facility::factory()->create();
    $this->admin = User::factory()->withRole('admin')->for($this->facility)->create();
    $this->travelTo(now()->setDate(2026, 12, 8)->setTime(2, 30));

    $this->movement = function (array $overrides = []): MedicationStockMovement {
        $movement = new MedicationStockMovement(array_replace([
            'facility_id' => $this->facility->id,
            'medication_id' => 1,
            'medication_name' => 'Original name',
            'medication_dosage' => '500 mg',
            'type' => StockMovementType::Entry,
            'quantity_before' => '0.00',
            'quantity_change' => '1.25',
            'quantity_after' => '1.25',
            'stock_unit' => 'tablet',
            'user_id' => $this->admin->id,
            'user_name' => $this->admin->name,
        ], $overrides));
        $movement->created_at = $overrides['created_at'] ?? '2026-12-05 12:00:00';
        $movement->save();

        return $movement;
    };
});

it('uses the system local day for defaults, filtering and displayed instants', function () {
    $write = $this->movement;
    $before = $write(['created_at' => '2026-12-05 02:59:59']);
    $start = $write(['created_at' => '2026-12-05 03:00:00', 'expiration_date' => '2027-06-30']);
    $end = $write(['created_at' => '2026-12-06 02:59:59']);
    $write(['created_at' => '2026-12-06 03:00:00']);

    $this->actingAs($this->admin)->getJson(STOCK_MOVEMENT_REPORT_PATH)->assertOk()
        ->assertJsonPath('data.period', ['from' => '2026-11-08', 'to' => '2026-12-07', 'timezone' => 'America/Sao_Paulo']);

    $response = $this->getJson(STOCK_MOVEMENT_REPORT_PATH.'?from=2026-12-05&to=2026-12-05')->assertOk();
    expect(array_column($response->json('data.rows'), 'id'))->toBe([$end->id, $start->id]);
    $response->assertJsonPath('data.rows.1.created_at', '2026-12-05T00:00:00-03:00')
        ->assertJsonPath('data.rows.1.expiration_date', '2027-06-30')
        ->assertJsonPath('data.rows.1.quantity_before', '0.00')
        ->assertJsonPath('data.rows.1.quantity_change', '1.25')
        ->assertJsonPath('data.rows.1.quantity_after', '1.25')
        ->assertJsonPath('data.rows.1.requested_quantity', null)
        ->assertJsonPath('data.rows.1.storage_location', null)
        ->assertJsonPath('data.history_started_at', $before->created_at->copy()->setTimezone('America/Sao_Paulo')->toIso8601String());
});

it('validates filter shapes and inclusive maximum periods', function (array $query, string $error) {
    $this->actingAs($this->admin)->getJson(STOCK_MOVEMENT_REPORT_PATH.'?'.http_build_query($query))
        ->assertUnprocessable()->assertJsonValidationErrors($error);
})->with([
    'inverted period' => [['from' => '2026-12-05', 'to' => '2026-12-01'], 'to'],
    '367 days' => [['from' => '2026-01-01', 'to' => '2027-01-02'], 'to'],
    'array date' => [['from' => ['2026-12-01'], 'to' => '2026-12-05'], 'from'],
    'invalid date' => [['to' => '2026-02-30'], 'to'],
    'blank type list item' => [['type' => ['']], 'type.0'],
    'scalar type' => [['type' => 'entry'], 'type'],
    'unknown type' => [['type' => ['unknown']], 'type.0'],
    'nested type' => [['type' => [['entry']]], 'type.0'],
    'nonpositive page' => [['page' => 0], 'page'],
    'unknown medication' => [['medication_id' => 9_999], 'medication_id'],
]);

it('accepts 366 inclusive days and treats out-of-range pages as empty', function () {
    $this->actingAs($this->admin)->getJson(STOCK_MOVEMENT_REPORT_PATH.'?from=2026-01-01&to=2027-01-01&page='.PHP_INT_MAX)
        ->assertOk()->assertJsonPath('data.pagination.current_page', PHP_INT_MAX)->assertJsonPath('data.rows', []);
});

it('paginates stably and totals the filtered period with historic labels and separate units', function () {
    $write = $this->movement;
    $write([
        'type' => StockMovementType::OpeningBalance, 'created_at' => '2026-11-10 13:00:00',
        'quantity_change' => '25.00', 'quantity_after' => '25.00', 'user_id' => null, 'user_name' => null,
    ]);
    $write([
        'type' => StockMovementType::InitialEntry, 'created_at' => '2026-12-05 11:00:00',
        'quantity_change' => '2.50', 'quantity_after' => '2.50',
    ]);
    $ties = [];
    for ($i = 0; $i < 26; $i++) {
        $ties[] = $write([
            'medication_name' => $i === 25 ? 'Latest name' : 'Original name',
            'medication_dosage' => $i === 25 ? '250 mg' : '500 mg',
        ])->id;
    }
    $write(['medication_name' => 'Another unit', 'stock_unit' => 'ml']);
    $write([
        'type' => StockMovementType::DoseDeduction, 'quantity_before' => '2.00',
        'quantity_change' => '-2.00', 'quantity_after' => '0.00', 'requested_quantity' => '3.00',
    ]);
    $write([
        'type' => StockMovementType::DoseDeduction, 'quantity_change' => '0.00',
        'quantity_after' => '0.00', 'requested_quantity' => '1.00',
    ]);
    $base = STOCK_MOVEMENT_REPORT_PATH.'?from=2026-11-01&to=2026-12-05&medication_id=1';
    $response = $this->actingAs($this->admin)->getJson($base)->assertOk()
        ->assertJsonCount(25, 'data.rows')
        ->assertJsonPath('data.history_started_at', '2026-11-10T10:00:00-03:00')
        ->assertJsonPath('data.pagination', ['current_page' => 1, 'last_page' => 2, 'per_page' => 25, 'total' => 31])
        ->assertJsonPath('data.summary.entries.0', [
            'medication_id' => 1, 'medication_name' => 'Another unit', 'medication_dosage' => '500 mg',
            'stock_unit' => 'ml', 'total_quantity' => '1.25', 'movements' => 1,
        ])
        ->assertJsonPath('data.summary.entries.1', [
            'medication_id' => 1, 'medication_name' => 'Latest name', 'medication_dosage' => '250 mg',
            'stock_unit' => 'tablet', 'total_quantity' => '35.00', 'movements' => 27,
        ])
        ->assertJsonPath('data.summary.deductions.0.deducted_quantity', '2.00')
        ->assertJsonPath('data.summary.deductions.0.uncovered_quantity', '2.00');
    expect(array_slice(array_column($response->json('data.rows'), 'id'), 3))->toBe(array_slice(array_reverse($ties), 0, 22));

    $this->getJson($base.'&page=2')->assertOk()->assertJsonPath('data.rows.5.type', 'opening_balance')
        ->assertJsonPath('data.rows.5.user', null);
    $this->getJson($base.'&page=3')->assertOk()->assertJsonPath('data.rows', [])
        ->assertJsonPath('data.pagination.current_page', 3)->assertJsonPath('data.summary', $response->json('data.summary'));
    $this->getJson($base.'&type[]=dose_deduction')->assertOk()->assertJsonCount(2, 'data.rows')
        ->assertJsonPath('data.summary.entries', [])->assertJsonPath('data.rows.1.quantity_change', '-2.00');
    $this->getJson($base.'&type[]=initial_entry&type[]=dose_deduction')->assertOk()->assertJsonCount(3, 'data.rows')
        ->assertJsonPath('data.summary.entries.0.total_quantity', '2.50');
});

it('uses the first movement as the unfiltered start even without an opening balance', function () {
    $this->actingAs($this->admin)->getJson(STOCK_MOVEMENT_REPORT_PATH)->assertOk()->assertJsonPath('data.history_started_at', null);
    ($this->movement)(['created_at' => '2026-11-02 12:00:00']);
    ($this->movement)(['created_at' => '2026-12-05 12:00:00']);
    $this->getJson(STOCK_MOVEMENT_REPORT_PATH.'?from=2026-12-06&to=2026-12-06')->assertOk()
        ->assertJsonPath('data.rows', [])->assertJsonPath('data.history_started_at', '2026-11-02T09:00:00-03:00');
});

it('reads original names after source data is renamed or deleted', function () {
    $medication = Medication::factory()->for($this->facility)->create(['name' => 'Original medication', 'stock_unit' => 'tablet']);
    $location = StorageLocation::factory()->for($this->facility)->create(['name' => 'Original cabinet']);
    $this->admin->update(['name' => 'Original actor']);
    $this->actingAs($this->admin)->postJson("/api/medications/{$medication->id}/stock-entries", [
        'quantity' => '2.50', 'expected_stock_unit' => 'tablet',
        'lot_number' => 'LOT-1', 'expiration_date' => '2027-12-31', 'storage_location_id' => $location->id,
    ])->assertCreated();
    $medication->update(['name' => 'Renamed medication']);
    $medication->delete();
    $location->update(['name' => 'Renamed cabinet']);
    $location->delete();
    $this->admin->update(['name' => 'Renamed actor']);
    $this->admin->delete();

    $nurse = User::factory()->withRole('nurse')->for($this->facility)->create();
    $filter = "?medication_id={$medication->id}";
    $this->actingAs($nurse)->getJson(STOCK_MOVEMENT_REPORT_PATH.$filter)->assertOk()
        ->assertJsonPath('data.rows.0.medication.name', 'Original medication')
        ->assertJsonPath('data.rows.0.storage_location.name', 'Original cabinet')
        ->assertJsonPath('data.rows.0.user.name', 'Original actor')
        ->assertJsonPath('data.summary.entries.0.medication_name', 'Original medication');
    $this->getJson(STOCK_MOVEMENT_REPORT_PATH."/medications?ids[]={$medication->id}")->assertOk()
        ->assertJsonPath('data.0.name', 'Original medication');
    $csv = $this->get(STOCK_MOVEMENT_REPORT_PATH.'/export'.$filter)->assertOk()->streamedContent();
    expect($csv)->toContain('Original medication', 'Original cabinet', 'Original actor')->not->toContain('Renamed');
});

it('searches all historical names and doses, escapes wildcards and resolves ids beyond the limit', function () {
    $write = $this->movement;
    foreach (range(1, 50) as $id) {
        $write(['medication_id' => $id, 'medication_name' => sprintf('Item %02d', $id)]);
    }
    $write(['medication_id' => 51, 'medication_name' => 'ÁCIDO 100%_!', 'medication_dosage' => '4 mg', 'created_at' => '2026-11-30 13:00:00']);
    $write(['medication_id' => 51, 'medication_name' => 'ZZ current', 'medication_dosage' => '5 mg']);
    $write(['medication_id' => 52, 'medication_name' => 'ZZ Ácido 100XYZ']);

    $base = STOCK_MOVEMENT_REPORT_PATH.'/medications';
    $this->actingAs($this->admin)->getJson($base)->assertOk()->assertJsonCount(50, 'data')->assertJsonPath('data.49.id', 50);
    foreach (['ácido 100%_!', '4 MG'] as $search) {
        $this->getJson($base.'?'.http_build_query(['search' => $search]))->assertOk()
            ->assertExactJson(['data' => [['id' => 51, 'name' => 'ZZ current', 'dosage' => '5 mg']]]);
    }
    $this->getJson($base.'?ids[]=51&ids[]=999&search[]=ignored')->assertOk()
        ->assertExactJson(['data' => [['id' => 51, 'name' => 'ZZ current', 'dosage' => '5 mg']]]);
    $this->getJson($base.'?'.http_build_query(['ids' => range(1, 51)]))->assertUnprocessable()->assertJsonValidationErrors('ids');
});

it('streams the CSV in stable order across batches with safe text and signed decimal cells', function () {
    $write = $this->movement;
    foreach (range(1, 501) as $i) {
        $write(['type' => StockMovementType::DoseDeduction, 'quantity_change' => '-2.00', 'requested_quantity' => '3.00']);
    }
    $latest = $write([
        'type' => StockMovementType::DoseDeduction, 'medication_name' => '-2.00', 'resident_name' => '=1+1',
        'quantity_change' => '-0.25', 'requested_quantity' => '0.25',
    ]);
    $write();
    $response = $this->actingAs($this->admin)
        ->get(STOCK_MOVEMENT_REPORT_PATH.'/export?to=2026-12-07&type[]=dose_deduction&page=ignored')
        ->assertOk()->assertHeader('Content-Type', 'text/csv; charset=UTF-8');
    expect($response->headers->get('Content-Disposition'))->toContain('stock-movements-2026-12-07.csv');
    $csv = $response->streamedContent();
    expect($csv)->toStartWith("\xEF\xBB\xBF");
    $rows = array_map(fn ($row) => str_getcsv($row, ';', '"', ''), explode("\n", trim(substr($csv, 3))));
    expect($rows[0])->toBe([
        'movement_id', 'created_at', 'type', 'medication_id', 'medication_name', 'medication_dosage',
        'quantity_before', 'quantity_change', 'quantity_after', 'requested_quantity',
        'stock_unit', 'previous_stock_unit', 'lot_number', 'expiration_date',
        'storage_location_id', 'storage_location_name', 'medication_schedule_id', 'resident_name',
        'user_id', 'user_name',
    ]);
    expect(array_map('intval', array_column(array_slice($rows, 1), 0)))->toBe(range($latest->id, 1))
        ->and($rows[1][1])->toBe('2026-12-05T09:00:00-03:00')
        ->and($rows[1][4])->toBe("'-2.00")
        ->and($rows[1][7])->toBe('-0.25')
        ->and($rows[1][17])->toBe("'=1+1")
        ->and($rows[502][7])->toBe('-2.00');
});

it('scopes all reads, totals, filter options and the history start to the authenticated facility', function () {
    $other = Facility::factory()->create();
    $write = $this->movement;
    $write(['medication_id' => 9, 'facility_id' => $other->id, 'medication_name' => 'Foreign', 'created_at' => '2026-11-01 12:00:00']);
    $local = $write(['medication_id' => 8, 'medication_name' => 'Local']);
    $write(['medication_id' => 8, 'facility_id' => $other->id, 'medication_name' => 'Foreign match', 'quantity_change' => '99.00']);

    $this->actingAs($this->admin)->getJson(STOCK_MOVEMENT_REPORT_PATH."?facility_id={$other->id}")->assertOk()
        ->assertJsonCount(1, 'data.rows')->assertJsonPath('data.rows.0.id', $local->id)
        ->assertJsonPath('data.summary.entries.0.total_quantity', '1.25')
        ->assertJsonPath('data.history_started_at', '2026-12-05T09:00:00-03:00');
    $this->getJson(STOCK_MOVEMENT_REPORT_PATH.'?medication_id=9')->assertUnprocessable()->assertJsonValidationErrors('medication_id');
    $this->getJson(STOCK_MOVEMENT_REPORT_PATH.'/export?medication_id=9')->assertUnprocessable()->assertJsonValidationErrors('medication_id');
    $this->getJson(STOCK_MOVEMENT_REPORT_PATH.'/medications?ids[]=8&ids[]=9')->assertOk()
        ->assertJsonPath('data.0.name', 'Local')->assertJsonCount(1, 'data');
    $this->getJson(STOCK_MOVEMENT_REPORT_PATH.'/medications?search=Foreign')->assertOk()->assertJsonPath('data', []);
    expect($this->get(STOCK_MOVEMENT_REPORT_PATH.'/export')->assertOk()->streamedContent())->toContain('Local')->not->toContain('Foreign');
});

it('requires a report role and a facility at every endpoint', function (?string $role, bool $hasFacility, int $status) {
    if ($role !== null) {
        $actor = User::factory()->withRole($role)->create(['facility_id' => $hasFacility ? $this->facility->id : null]);
        if ($role === 'head_nurse') {
            $actor->assignRole('nurse');
        }
        $this->actingAs($actor);
    }
    foreach (['', '/medications', '/export'] as $suffix) {
        $this->getJson(STOCK_MOVEMENT_REPORT_PATH.$suffix)->assertStatus($status);
    }
})->with([
    ['admin', true, 200], ['nurse', true, 200], ['head_nurse', true, 200],
    ['caregiver', true, 403], ['kitchen', true, 403], ['nutritionist', true, 403],
    ['familiar', true, 403], ['doctor', true, 403], ['admin', false, 403], ['nurse', false, 403],
    [null, false, 401],
]);

it('audits report views and exports with the existing event and skips medication options', function () {
    Event::fake([RecordAccessed::class]);

    $this->actingAs($this->admin)->getJson(STOCK_MOVEMENT_REPORT_PATH.'/medications')->assertOk();
    Event::assertNotDispatched(RecordAccessed::class);
    $this->getJson(STOCK_MOVEMENT_REPORT_PATH)->assertOk();
    $this->get(STOCK_MOVEMENT_REPORT_PATH.'/export')->assertOk();

    foreach (['view', 'export'] as $action) {
        Event::assertDispatched(RecordAccessed::class, fn (RecordAccessed $event) => $event->modelClass === 'report.stock-movements'
            && $event->modelId === null && $event->residentId === null
            && $event->userId === (string) $this->admin->id && $event->action === $action);
    }
});
