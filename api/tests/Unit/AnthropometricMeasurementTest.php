<?php

use App\Enums\AnthropometricStatus;
use App\Models\AnthropometricMeasurement;
use App\Models\Facility;
use App\Models\Resident;
use App\Models\User;
use Illuminate\Database\QueryException;

beforeEach(function () {
    $this->resident = Resident::factory()->create(['facility_id' => Facility::factory()]);
    $this->user = User::factory()->create(['facility_id' => $this->resident->facility_id]);
    $this->measurement = $this->resident->anthropometricMeasurements()->create([
        'recorded_by' => $this->user->id,
        'measured_at' => now(),
        'weight_kg' => 70,
        'height_cm' => 170,
        'bmi' => 24.2,
    ]);
    $this->invalidation = [
        'status' => AnthropometricStatus::EnteredInError,
        'invalidated_by' => $this->user->id,
        'invalidated_at' => now(),
        'invalidation_reason' => 'Measurement entered for the wrong resident',
    ];
});

it('allows the complete transition and updates the timestamp', function () {
    $this->travel(1)->minute();

    $this->measurement->forceFill($this->invalidation)->save();

    $stored = $this->measurement->fresh();
    expect($stored->status)->toBe(AnthropometricStatus::EnteredInError)
        ->and($stored->invalidated_by)->toBe($this->user->id)
        ->and($stored->invalidated_at->toDateTimeString())->toBe($this->invalidation['invalidated_at']->toDateTimeString())
        ->and($stored->invalidation_reason)->toBe($this->invalidation['invalidation_reason'])
        ->and($stored->updated_at->toDateTimeString())->toBe(now()->toDateTimeString());
});

it('blocks all changes outside a complete invalidation', function (string $scenario) {
    $changes = match ($scenario) {
        'measurement' => ['weight_kg' => 71],
        'metadata' => ['invalidation_reason' => 'Incomplete'],
        'missing actor' => array_diff_key($this->invalidation, ['invalidated_by' => true]),
        'missing timestamp' => array_diff_key($this->invalidation, ['invalidated_at' => true]),
        'missing reason' => array_diff_key($this->invalidation, ['invalidation_reason' => true]),
        'blank reason' => array_replace($this->invalidation, ['invalidation_reason' => '   ']),
        'wrong status' => array_replace($this->invalidation, ['status' => AnthropometricStatus::Valid]),
        'additional change' => $this->invalidation + ['notes' => 'Edited'],
    };

    expect(fn () => $this->measurement->forceFill($changes)->save())->toThrow(LogicException::class);
    expect($this->measurement->fresh()->status)->toBe(AnthropometricStatus::Valid);
})->with(['measurement', 'metadata', 'missing actor', 'missing timestamp', 'missing reason', 'blank reason', 'wrong status', 'additional change']);

it('blocks later changes after a measurement is marked as entered in error', function (string $field, mixed $value) {
    $this->measurement->forceFill($this->invalidation)->save();

    expect(fn () => $this->measurement->forceFill([$field => $value])->save())->toThrow(LogicException::class);
})->with([
    'reverse transition' => ['status', AnthropometricStatus::Valid],
    'revise invalidation' => ['invalidation_reason', 'Different reason'],
    'edit weight' => ['weight_kg', 90],
]);

it('rejects direct creation as entered in error', function () {
    $copy = $this->measurement->replicate()->forceFill($this->invalidation);

    expect(fn () => $copy->save())->toThrow(LogicException::class);
});

it('blocks deletion of a measurement', function () {
    expect(fn () => $this->measurement->delete())->toThrow(LogicException::class);

    expect(AnthropometricMeasurement::find($this->measurement->id))->not->toBeNull();
});

it('retains measurements when a resident is soft deleted and restricts physical deletion', function () {
    $this->resident->delete();

    $this->assertSoftDeleted('residents', ['id' => $this->resident->id]);
    $this->assertDatabaseHas('anthropometric_measurements', ['id' => $this->measurement->id]);

    expect(fn () => $this->resident->forceDelete())->toThrow(QueryException::class);
    $this->assertSoftDeleted('residents', ['id' => $this->resident->id]);
});
