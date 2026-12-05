<?php

use App\Enums\StockMovementType;
use App\Events\RecordModified;
use App\Models\Facility;
use App\Models\Medication;
use App\Models\MedicationStockAlert;
use App\Models\MedicationStockMovement;
use App\Models\StorageLocation;
use App\Models\User;
use App\Services\MedicationStockService;
use Database\Seeders\PermissionSeeder;
use Illuminate\Database\Events\TransactionBeginning;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
    $this->facility = Facility::factory()->create();
    $this->user = User::factory()->withRole('admin')->create(['facility_id' => $this->facility->id]);
    // Entries need an active location; omitting the field keeps this one.
    $this->entryMetadata = ['lot_number' => 'LT-100', 'expiration_date' => '2030-01-01'];
    $this->location = StorageLocation::factory()->create(['facility_id' => $this->facility->id]);
    $this->medication = Medication::factory()->create([
        'facility_id' => $this->facility->id,
        'stock_quantity' => 500,
        'stock_unit' => 'tablet',
        'status' => 'active',
        'storage_location_id' => $this->location->id,
    ]);
});

it('adds to the current balance and ignores client stock', function () {
    $this->medication->update(['stock_quantity' => 485]);
    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => 100, 'expected_stock_unit' => 'tablet', 'stock_quantity' => 600,
    ])->assertCreated()->assertJsonPath('data.stock_quantity', '585.00');
});

it('rejects invalid entry quantities', function ($quantity) {
    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => $quantity, 'expected_stock_unit' => 'tablet',
    ])->assertUnprocessable()->assertJsonValidationErrors('quantity');
})->with([0, -1, '0.001', 'text', '100000000']);

it('rejects missing, null or empty lot and expiration values even when the medication already has them', function (string $field, string $case) {
    $this->medication->update($this->entryMetadata);
    $payload = $this->entryMetadata + ['quantity' => 1, 'expected_stock_unit' => 'tablet'];
    if ($case === 'omitted') {
        unset($payload[$field]);
    } else {
        $payload[$field] = $case === 'null' ? null : '';
    }

    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", $payload)
        ->assertUnprocessable()->assertJsonValidationErrors($field);

    expect($this->medication->fresh()->stock_quantity)->toBe('500.00')
        ->and($this->medication->stockMovements()->exists())->toBeFalse();
})->with(['lot_number', 'expiration_date'])->with(['omitted', 'null', 'empty']);

it('prevents stale adjustments and preserves other fields', function () {
    Event::fake([RecordModified::class]);
    $this->actingAs($this->user)->putJson("/api/medications/{$this->medication->id}", [
        'stock_quantity' => 500, 'expected_stock_quantity' => 600,
        'expected_stock_unit' => 'tablet', 'dosage' => 'changed',
    ])->assertStatus(409);
    expect($this->medication->fresh()->dosage)->not->toBe('changed');
    expect($this->medication->stockMovements()->exists())->toBeFalse();
    Event::assertNotDispatched(RecordModified::class);
});

it('requires the expected unit even for the same balance', function () {
    $this->actingAs($this->user)->putJson("/api/medications/{$this->medication->id}", [
        'stock_quantity' => 500,
    ])->assertUnprocessable()->assertJsonValidationErrors('expected_stock_unit');
});

it('rejects users from other facilities', function () {
    $other = User::factory()->withRole('admin')->create(['facility_id' => Facility::factory()->create()->id]);
    $this->actingAs($other)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => 5, 'expected_stock_unit' => 'tablet',
    ])->assertForbidden();
    expect($this->medication->fresh()->stock_quantity)->toBe('500.00');
    expect($this->medication->stockMovements()->exists())->toBeFalse();
});

it('applies an adjustment only with the expected balance and unit', function () {
    $this->actingAs($this->user)->putJson("/api/medications/{$this->medication->id}", [
        'stock_quantity' => '15.25', 'expected_stock_quantity' => 500, 'expected_stock_unit' => 'tablet',
    ])->assertOk()->assertJsonPath('data.stock_quantity', '15.25');
});

it('rejects a changed unit and preserves the balance', function () {
    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => 5, 'expected_stock_unit' => 'ml',
    ])->assertStatus(409);
    expect($this->medication->fresh()->stock_quantity)->toBe('500.00');
    expect($this->medication->stockMovements()->exists())->toBeFalse();
});

it('rejects discontinued medication and overflow', function () {
    $this->medication->update(['status' => 'discontinued']);
    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => 1, 'expected_stock_unit' => 'tablet',
    ])->assertUnprocessable()->assertJsonValidationErrors('medication');
    $this->medication->update(['status' => 'active', 'stock_quantity' => '99999999.99']);
    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => '0.01', 'expected_stock_unit' => 'tablet',
    ])->assertUnprocessable()->assertJsonValidationErrors('quantity');
});

it('rejects an expected balance without an adjustment', function () {
    $this->actingAs($this->user)->putJson("/api/medications/{$this->medication->id}", [
        'expected_stock_quantity' => 500, 'dosage' => 'changed',
    ])->assertUnprocessable()->assertJsonValidationErrors('expected_stock_quantity');
    expect($this->medication->fresh()->dosage)->not->toBe('changed');
});

it('checks roles for stock entries', function (string $role, int $status) {
    $user = User::factory()->withRole($role)->create(['facility_id' => $this->facility->id]);
    $this->actingAs($user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => '0.25', 'expected_stock_unit' => 'tablet',
    ])->assertStatus($status);
    expect($this->medication->stockMovements()->count())->toBe($status === 201 ? 1 : 0);
})->with([['admin', 201], ['nurse', 201], ['caregiver', 403], ['familiar', 403]]);

it('keeps the first entry and its attribution unchanged after a different lot and source record edits', function () {
    $this->freezeTime();
    $this->medication->update(['name' => 'Original medication', 'dosage' => '20 mg']);
    $endpoint = "/api/medications/{$this->medication->id}/stock-entries";

    $this->actingAs($this->user)->postJson($endpoint, $this->entryMetadata + [
        'quantity' => '0.25', 'expected_stock_unit' => 'tablet', 'user_name' => 'Untrusted',
    ])->assertCreated()->assertJsonPath('data.stock_quantity', '500.25');

    $first = $this->medication->stockMovements()->sole();
    expect($first)->toMatchArray([
        'facility_id' => $this->facility->id,
        'medication_id' => $this->medication->id,
        'medication_name' => 'Original medication',
        'medication_dosage' => '20 mg',
        'type' => StockMovementType::Entry->value,
        'quantity_before' => '500.00',
        'quantity_change' => '0.25',
        'quantity_after' => '500.25',
        'stock_unit' => 'tablet',
        'lot_number' => 'LT-100',
        'storage_location_id' => $this->location->id,
        'storage_location_name' => $this->location->name,
        'user_id' => $this->user->id,
        'user_name' => $this->user->name,
    ]);
    expect($first->expiration_date->toDateString())->toBe('2030-01-01')
        ->and($first->created_at->toDateTimeString())->toBe(now()->toDateTimeString());

    $this->user->update(['name' => 'Renamed user']);
    $this->medication->update(['name' => 'Renamed medication']);
    $this->location->update(['name' => 'Renamed location']);
    $destination = StorageLocation::factory()->create(['facility_id' => $this->facility->id]);
    $this->postJson($endpoint, [
        'quantity' => 2, 'expected_stock_unit' => 'tablet', 'lot_number' => 'LT-200',
        'expiration_date' => '2030-12-01', 'storage_location_id' => $destination->id,
    ])->assertCreated();

    $second = $this->medication->stockMovements()->whereKeyNot($first->id)->sole();
    expect($second->lot_number)->toBe('LT-200')
        ->and($second->storage_location_name)->toBe($destination->name);

    $this->medication->delete();
    $this->location->delete();
    expect($first->fresh()->getAttributes())->toBe($first->getAttributes());
});

it('records only real adjustments and records a unit change before any combined adjustment', function () {
    $endpoint = "/api/medications/{$this->medication->id}";
    $this->actingAs($this->user)->putJson($endpoint, [
        'stock_quantity' => 500, 'expected_stock_unit' => 'tablet',
    ])->assertOk();
    expect($this->medication->stockMovements()->exists())->toBeFalse();

    $this->putJson($endpoint, [
        'stock_quantity' => '501.25', 'expected_stock_quantity' => 500, 'expected_stock_unit' => 'tablet',
    ])->assertOk();
    $this->putJson($endpoint, ['stock_unit' => 'ml'])->assertOk();
    $this->putJson($endpoint, [
        'stock_quantity' => '500.25', 'expected_stock_quantity' => '501.25',
        'expected_stock_unit' => 'ml', 'stock_unit' => 'capsule',
    ])->assertOk();

    $movements = $this->medication->stockMovements()->orderBy('id')->get();
    expect($movements->map(fn ($movement) => [
        $movement->type, $movement->quantity_before, $movement->quantity_change,
        $movement->quantity_after, $movement->previous_stock_unit, $movement->stock_unit,
    ])->all())->toBe([
        [StockMovementType::Adjustment, '500.00', '1.25', '501.25', null, 'tablet'],
        [StockMovementType::UnitChange, '501.25', '0.00', '501.25', 'tablet', 'ml'],
        [StockMovementType::UnitChange, '501.25', '0.00', '501.25', 'ml', 'capsule'],
        [StockMovementType::Adjustment, '501.25', '-1.00', '500.25', null, 'capsule'],
    ]);
    expect($movements->pluck('user_id')->unique()->all())->toBe([$this->user->id])
        ->and($movements->pluck('lot_number')->unique()->all())->toBe([null]);
});

it('rolls back entry metadata and stock if creating the movement fails', function () {
    Event::fake([RecordModified::class]);
    $before = $this->medication->fresh()->only(['stock_quantity', 'lot_number', 'expiration_date', 'storage_location_id']);
    $destination = StorageLocation::factory()->create(['facility_id' => $this->facility->id]);
    MedicationStockMovement::creating(fn () => throw new RuntimeException('Movement could not be recorded.'));

    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", $this->entryMetadata + [
        'quantity' => 2, 'expected_stock_unit' => 'tablet', 'storage_location_id' => $destination->id,
    ])->assertInternalServerError();

    expect($this->medication->fresh()->only(array_keys($before)))->toEqual($before)
        ->and($this->medication->stockMovements()->exists())->toBeFalse();
    Event::assertNotDispatched(RecordModified::class);
});

it('audits an entry and an applied adjustment after commit', function () {
    Event::fake([RecordModified::class]);
    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => 1, 'expected_stock_unit' => 'tablet',
    ])->assertCreated();
    Event::assertDispatched(RecordModified::class, fn ($event) => $event->modelClass === Medication::class && $event->modelId === (string) $this->medication->id && $event->userId === (string) $this->user->id && $event->action === 'update');
    Event::fake([RecordModified::class]);
    $this->actingAs($this->user)->putJson("/api/medications/{$this->medication->id}", [
        'stock_quantity' => 10, 'expected_stock_quantity' => 501, 'expected_stock_unit' => 'tablet',
    ])->assertOk();
    Event::assertDispatched(RecordModified::class, fn ($event) => $event->modelClass === Medication::class && $event->action === 'update');
});

it('does not dispatch audit events when an outer transaction rolls back', function (string $operation) {
    Event::fake([RecordModified::class]);
    DB::beginTransaction();
    try {
        if ($operation === 'entry') {
            $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
                ...$this->entryMetadata,
                'quantity' => 1, 'expected_stock_unit' => 'tablet',
            ])->assertCreated();
        } else {
            $this->actingAs($this->user)->putJson("/api/medications/{$this->medication->id}", [
                'stock_quantity' => 10, 'expected_stock_quantity' => 500, 'expected_stock_unit' => 'tablet',
            ])->assertOk();
        }
        Event::assertNotDispatched(RecordModified::class);
    } finally {
        DB::rollBack(); // Even on failure: an open transaction would break the next tests.
    }
    Event::assertNotDispatched(RecordModified::class);
    expect($this->medication->fresh()->stock_quantity)->toBe('500.00');
})->with(['entry', 'adjustment']);

it('resolves an active stock alert through the observer', function () {
    $this->medication->update(['stock_quantity' => 5, 'minimum_stock_threshold' => 20]);
    $alert = MedicationStockAlert::where('medication_id', $this->medication->id)->where('status', 'active')->firstOrFail();
    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => 20, 'expected_stock_unit' => 'tablet',
    ])->assertCreated();
    expect($alert->fresh()->status)->toBe('resolved');
});

it('accepts the same balance with the correct unit and updates other fields', function () {
    $this->actingAs($this->user)->putJson("/api/medications/{$this->medication->id}", [
        'stock_quantity' => 500, 'expected_stock_unit' => 'tablet', 'dosage' => 'Updated dosage',
    ])->assertOk();
    expect($this->medication->fresh()->stock_quantity)->toBe('500.00')->and($this->medication->fresh()->dosage)->toBe('Updated dosage');
});

it('checks expected balance even when the submitted balance is unchanged', function () {
    Event::fake([RecordModified::class]);
    $this->actingAs($this->user)->putJson("/api/medications/{$this->medication->id}", [
        'stock_quantity' => 500, 'expected_stock_quantity' => 100, 'expected_stock_unit' => 'tablet', 'dosage' => 'changed',
    ])->assertStatus(409);
    expect($this->medication->fresh()->dosage)->not->toBe('changed');
    Event::assertNotDispatched(RecordModified::class);
    $this->actingAs($this->user)->putJson("/api/medications/{$this->medication->id}", [
        'stock_quantity' => 500, 'expected_stock_quantity' => 500, 'expected_stock_unit' => 'tablet',
    ])->assertOk();
});

it('rejects a different balance without expected balance or with a different unit', function () {
    Event::fake([RecordModified::class]);
    $this->actingAs($this->user)->putJson("/api/medications/{$this->medication->id}", [
        'stock_quantity' => 1, 'expected_stock_unit' => 'tablet', 'dosage' => 'changed',
    ])->assertUnprocessable()->assertJsonValidationErrors('expected_stock_quantity');
    $this->actingAs($this->user)->putJson("/api/medications/{$this->medication->id}", [
        'stock_quantity' => 1, 'expected_stock_unit' => 'ml', 'expected_stock_quantity' => 500, 'dosage' => 'changed',
    ])->assertStatus(409);
    expect($this->medication->fresh()->stock_quantity)->toBe('500.00')->and($this->medication->fresh()->dosage)->not->toBe('changed');
    Event::assertNotDispatched(RecordModified::class);
});

it('validates creation and threshold precision and range', function (string $field, mixed $value, int $status) {
    $this->actingAs($this->user)->postJson('/api/medications', [
        'name' => 'Test medication', 'form' => 'oral', $field => $value,
        'lot_number' => 'LT-1', 'expiration_date' => '2028-01-31',
        'storage_location_id' => StorageLocation::factory()->create(['facility_id' => $this->facility->id])->id,
    ])->assertStatus($status);
    if ($field === 'minimum_stock_threshold') {
        $this->actingAs($this->user)->putJson("/api/medications/{$this->medication->id}", [$field => $value])->assertStatus($status === 201 ? 200 : $status);
    }
})->with(['stock_quantity', 'minimum_stock_threshold'])->with([[-1, 422], ['0.001', 422], ['100000000', 422], [0, 201], ['99999999.99', 201]]);

it('validates the absolute stock adjustment range', function (mixed $value, int $status) {
    $this->actingAs($this->user)->putJson("/api/medications/{$this->medication->id}", [
        'stock_quantity' => $value, 'expected_stock_quantity' => 500, 'expected_stock_unit' => 'tablet',
    ])->assertStatus($status);
})->with([[-1, 422], ['0.001', 422], ['100000000', 422], [0, 200], ['99999999.99', 200]]);

it('accepts the largest decimal result and rejects overflow', function () {
    $this->medication->update(['stock_quantity' => '99999999.98']);
    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => '0.01', 'expected_stock_unit' => 'tablet',
    ])->assertCreated()->assertJsonPath('data.stock_quantity', '99999999.99');
    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => '0.01', 'expected_stock_unit' => 'tablet',
    ])->assertUnprocessable()->assertJsonValidationErrors('quantity');
    expect($this->medication->fresh()->stock_quantity)->toBe('99999999.99');
});

it('rejects locations from another facility or soft deleted locations', function (bool $deleted) {
    $location = StorageLocation::factory()->create(['facility_id' => $deleted ? $this->facility->id : Facility::factory()->create()->id]);
    if ($deleted) {
        $location->delete();
    }
    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => 1, 'expected_stock_unit' => 'tablet', 'storage_location_id' => $location->id,
    ])->assertUnprocessable()->assertJsonValidationErrors('storage_location_id');
})->with([true, false]);

it('rejects stock entries for deleted medications', function () {
    $this->medication->delete();
    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => 1, 'expected_stock_unit' => 'tablet',
    ])->assertNotFound();
});

it('updates supplied metadata and ignores fields outside the contract', function () {
    $location = StorageLocation::factory()->create(['facility_id' => $this->facility->id]);
    $other = Facility::factory()->create();
    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        'quantity' => 10, 'expected_stock_unit' => 'tablet', 'lot_number' => 'new lot', 'expiration_date' => '2030-01-01',
        'storage_location_id' => $location->id, 'facility_id' => $other->id, 'stock_quantity' => 999,
        'supplier' => 'ignored', 'invoice' => 'ignored', 'notes' => 'ignored', 'manufactured_at' => '2020-01-01',
    ])->assertCreated()->assertJsonPath('data.stock_quantity', '510.00');
    $medication = $this->medication->fresh();
    expect($medication->facility_id)->toBe($this->facility->id)->and($medication->lot_number)->toBe('new lot')
        ->and($medication->storage_location_id)->toBe($location->id)->and($medication->expiration_date->format('Y-m-d'))->toBe('2030-01-01');
});

it('rechecks medication status from the database after an earlier read', function () {
    $stale = Medication::findOrFail($this->medication->id);
    $this->medication->update(['status' => 'discontinued']);
    Event::fake([RecordModified::class]);
    try {
        app(MedicationStockService::class)->addEntry($stale, [
            'quantity' => 5, 'expected_stock_unit' => 'tablet', 'lot_number' => 'changed',
        ], $this->user);
        $this->fail('Expected a validation exception.');
    } catch (ValidationException $exception) {
        expect($exception->errors())->toHaveKey('medication');
    }
    expect($this->medication->fresh()->stock_quantity)->toBe('500.00')->and($this->medication->fresh()->lot_number)->not->toBe('changed');
    Event::assertNotDispatched(RecordModified::class);
});

it('never adds stock without an active location on the medication', function (string $case) {
    $payload = ['quantity' => 10, 'expected_stock_unit' => 'tablet'] + $this->entryMetadata;
    match ($case) {
        // null would unlink the location while adding stock
        'null' => $payload['storage_location_id'] = null,
        // omitted: the current location is inactive, deleted or missing
        'current inactive' => $this->location->update(['is_active' => false]),
        'current deleted' => $this->location->delete(),
        'no current' => $this->medication->update(['storage_location_id' => null]),
    };

    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", $payload)
        ->assertUnprocessable()->assertJsonValidationErrors('storage_location_id');

    expect($this->medication->fresh()->stock_quantity)->toBe('500.00');
})->with(['null', 'current inactive', 'current deleted', 'no current']);

it('accepts an omitted location when the current one is active, and a new active one', function () {
    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => 10, 'expected_stock_unit' => 'tablet',
    ])->assertCreated()->assertJsonPath('data.storage_location_id', $this->location->id);

    $this->location->update(['is_active' => false]);
    $other = StorageLocation::factory()->create(['facility_id' => $this->facility->id]);
    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => 10, 'expected_stock_unit' => 'tablet', 'storage_location_id' => $other->id,
    ])->assertCreated()->assertJsonPath('data.storage_location_id', $other->id);
});

it('rejects a missing expected unit before starting a transaction', function () {
    Event::fake([RecordModified::class, TransactionBeginning::class]);
    $originalDosage = $this->medication->dosage;
    $this->actingAs($this->user)->putJson("/api/medications/{$this->medication->id}", [
        'stock_quantity' => 500, 'dosage' => 'changed',
    ])->assertUnprocessable()->assertJsonValidationErrors('expected_stock_unit');
    expect($this->medication->fresh()->stock_quantity)->toBe('500.00')->and($this->medication->fresh()->dosage)->toBe($originalDosage);
    Event::assertNotDispatched(RecordModified::class);
    Event::assertNotDispatched(TransactionBeginning::class);
});

it('rejects a stock entry into an inactive storage location', function () {
    $location = StorageLocation::factory()->create(['facility_id' => $this->facility->id, 'is_active' => false]);

    $this->actingAs($this->user)->postJson("/api/medications/{$this->medication->id}/stock-entries", [
        ...$this->entryMetadata,
        'quantity' => 10,
        'expected_stock_unit' => 'tablet',
        'storage_location_id' => $location->id,
    ])->assertUnprocessable()->assertJsonValidationErrors('storage_location_id');

    expect($this->medication->fresh()->stock_quantity)->toBe('500.00');
});

describe('initial stock on medication creation', function () {
    function initialStockPayload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Initial stock medication',
            'form' => 'oral',
            'stock_unit' => 'tablet',
            'stock_quantity' => 40,
            'lot_number' => 'LT-INIT',
            'expiration_date' => '2028-05-31',
        ], $overrides);
    }

    it('creates the medication with a zero balance and ignores the entry fields without quantity', function (array $extra) {
        $other = StorageLocation::factory()->create(['facility_id' => $this->facility->id]);
        $before = Medication::count();

        $response = $this->actingAs($this->user)->postJson('/api/medications', array_merge([
            'name' => 'No stock', 'form' => 'oral',
            'lot_number' => 'LT-X', 'expiration_date' => '2028-05-31', 'storage_location_id' => $other->id,
        ], $extra))->assertCreated();

        $medication = Medication::findOrFail($response->json('data.id'));
        expect(Medication::count())->toBe($before + 1)
            ->and($medication->stock_quantity)->toBe('0.00')
            ->and($medication->lot_number)->toBeNull()
            ->and($medication->expiration_date)->toBeNull()
            ->and($medication->storage_location_id)->toBeNull()
            ->and($medication->stockMovements()->exists())->toBeFalse();
    })->with([[[]], [['stock_quantity' => 0]], [['stock_quantity' => '0.00']]]);

    it('registers the initial stock through the stock entry service', function () {
        Event::fake([RecordModified::class]);
        $location = StorageLocation::factory()->create(['facility_id' => $this->facility->id]);

        $response = $this->actingAs($this->user)->postJson('/api/medications', initialStockPayload([
            'storage_location_id' => $location->id,
        ]))->assertCreated()
            ->assertJsonPath('data.stock_quantity', '40.00')
            ->assertJsonPath('data.lot_number', 'LT-INIT')
            ->assertJsonPath('data.expiration_date', '2028-05-31')
            ->assertJsonPath('data.storage_location_id', $location->id);

        $id = $response->json('data.id');
        $medication = Medication::findOrFail($id);
        expect($medication->stock_quantity)->toBe('40.00');
        $movement = $medication->stockMovements()->sole();
        expect($movement)->toMatchArray([
            'type' => StockMovementType::InitialEntry->value,
            'quantity_before' => '0.00',
            'quantity_change' => '40.00',
            'quantity_after' => '40.00',
            'stock_unit' => 'tablet',
            'lot_number' => 'LT-INIT',
            'storage_location_id' => $location->id,
            'storage_location_name' => $location->name,
            'user_id' => $this->user->id,
        ]);
        expect($movement->expiration_date->toDateString())->toBe('2028-05-31');
        // Emitted in order: the creation first, then the stock entry.
        expect(collect(Event::dispatched(RecordModified::class))
            ->map(fn (array $args) => [$args[0]->action, (int) $args[0]->modelId])->all())
            ->toBe([['create', $id], ['update', $id]]);
    });

    it('requires lot, expiration and storage location with a quantity above zero', function (string $missing) {
        $location = StorageLocation::factory()->create(['facility_id' => $this->facility->id]);
        $before = Medication::count();
        $payload = initialStockPayload(['storage_location_id' => $location->id]);
        unset($payload[$missing]);

        $this->actingAs($this->user)->postJson('/api/medications', $payload)
            ->assertUnprocessable()->assertJsonValidationErrors($missing);

        expect(Medication::count())->toBe($before);
    })->with(['lot_number', 'expiration_date', 'storage_location_id']);

    it('rejects a storage location from another facility or deleted', function (string $kind) {
        $before = Medication::count();
        $location = $kind === 'other'
            ? StorageLocation::factory()->create(['facility_id' => Facility::factory()->create()->id])
            : StorageLocation::factory()->create(['facility_id' => $this->facility->id]);
        if ($kind === 'deleted') {
            $location->delete();
        }
        if ($kind === 'inactive') {
            $location->update(['is_active' => false]);
        }

        $this->actingAs($this->user)->postJson('/api/medications', initialStockPayload([
            'storage_location_id' => $location->id,
        ]))->assertUnprocessable()->assertJsonValidationErrors('storage_location_id');

        expect(Medication::count())->toBe($before);
    })->with(['other', 'deleted', 'inactive']);

    it('rejects a quantity above the maximum and creates nothing', function () {
        $location = StorageLocation::factory()->create(['facility_id' => $this->facility->id]);
        $before = Medication::count();

        $this->actingAs($this->user)->postJson('/api/medications', initialStockPayload([
            'stock_quantity' => '100000000', 'storage_location_id' => $location->id,
        ]))->assertUnprocessable()->assertJsonValidationErrors('stock_quantity');

        expect(Medication::count())->toBe($before);
    });

    it('rolls back the medication when the entry fails', function () {
        Event::fake([RecordModified::class]);
        $location = StorageLocation::factory()->create(['facility_id' => $this->facility->id]);
        $before = Medication::count();
        MedicationStockMovement::creating(fn () => throw new RuntimeException('Movement could not be recorded.'));

        $this->actingAs($this->user)->postJson('/api/medications', initialStockPayload([
            'storage_location_id' => $location->id,
        ]))->assertInternalServerError();

        expect(Medication::count())->toBe($before);
        Event::assertNotDispatched(RecordModified::class);
    });

    it('ignores facility_id from the payload and refuses users without permission', function () {
        $location = StorageLocation::factory()->create(['facility_id' => $this->facility->id]);
        $otherFacility = Facility::factory()->create();

        $this->actingAs($this->user)->postJson('/api/medications', initialStockPayload([
            'storage_location_id' => $location->id, 'facility_id' => $otherFacility->id,
        ]))->assertCreated()->assertJsonPath('data.facility_id', $this->facility->id);

        $caregiver = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facility->id]);
        $this->actingAs($caregiver)->postJson('/api/medications', initialStockPayload([
            'storage_location_id' => $location->id,
        ]))->assertForbidden();
    });

    it('refuses users without permission before validating the payload', function (array $payload) {
        $caregiver = User::factory()->withRole('caregiver')->create(['facility_id' => $this->facility->id]);
        $before = Medication::count();

        // Quantity without lot, expiration and location, or no fields at all: still 403.
        $this->actingAs($caregiver)->postJson('/api/medications', $payload)->assertForbidden();

        expect(Medication::count())->toBe($before);
    })->with([
        'initial stock without the entry fields' => [['name' => 'X', 'form' => 'oral', 'stock_quantity' => 10]],
        'empty payload' => [[]],
    ]);

    it('refuses a discontinued medication with initial stock', function () {
        Event::fake([RecordModified::class]);
        $location = StorageLocation::factory()->create(['facility_id' => $this->facility->id]);
        $before = Medication::count();

        $this->actingAs($this->user)->postJson('/api/medications', initialStockPayload([
            'storage_location_id' => $location->id, 'status' => 'discontinued',
        ]))->assertUnprocessable()->assertJsonValidationErrors('status');

        expect(Medication::count())->toBe($before);
        Event::assertNotDispatched(RecordModified::class);
    });

    it('still creates a discontinued medication without initial stock', function () {
        $this->actingAs($this->user)->postJson('/api/medications', [
            'name' => 'Old medication', 'form' => 'oral', 'status' => 'discontinued',
        ])->assertCreated()
            ->assertJsonPath('data.status', 'discontinued')
            ->assertJsonPath('data.stock_quantity', '0.00');
    });
});
