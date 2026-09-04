<?php

use App\Models\Facility;
use App\Models\Medication;
use Illuminate\Support\Carbon;

beforeEach(function () {
    Facility::factory()->create();
});

it('cria um medicamento válido', function () {
    $facility = Facility::factory()->create();
    $medication = Medication::factory()->create(['facility_id' => $facility->id]);

    expect($medication->id)->not()->toBeNull();
    expect($medication->name)->not()->toBeNull();
    expect($medication->facility_id)->toBe($facility->id);
    expect($medication->facility)->not()->toBeNull();
});

it('soft delete não remove o registro do banco', function () {
    $medication = Medication::factory()->create();

    $medication->delete();

    expect(Medication::find($medication->id))->toBeNull();
    expect(Medication::withTrashed()->find($medication->id))->not()->toBeNull();
    expect(Medication::withTrashed()->find($medication->id)->deleted_at)->not()->toBeNull();
    expect(Medication::all()->count())->toBe(0);
});

it('stock_quantity e minimum_stock_threshold são decimais', function () {
    $medication = Medication::factory()->create([
        'stock_quantity' => 12.50,
        'minimum_stock_threshold' => 3.25,
    ]);

    expect((string) $medication->stock_quantity)->toBe('12.50');
    expect((string) $medication->minimum_stock_threshold)->toBe('3.25');
});

it('persiste os novos campos estendidos', function () {
    $medication = Medication::factory()->create([
        'dosage' => '50mg',
        'storage_conditions' => 'refrigerated',
        'lot_number' => 'LT-2026-001',
        'expiration_date' => '2027-12-31',
        'prescription_type' => 'special_control',
        'instructions' => 'Administrar com alimentos.',
    ]);

    $fresh = Medication::find($medication->id);

    expect($fresh->dosage)->toBe('50mg')
        ->and($fresh->storage_conditions)->toBe('refrigerated')
        ->and($fresh->lot_number)->toBe('LT-2026-001')
        ->and($fresh->expiration_date)->toBeInstanceOf(Carbon::class)
        ->and($fresh->expiration_date->format('Y-m-d'))->toBe('2027-12-31')
        ->and($fresh->prescription_type)->toBe('special_control')
        ->and($fresh->instructions)->toBe('Administrar com alimentos.');
});
