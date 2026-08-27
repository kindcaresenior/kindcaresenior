<?php

use App\Models\Facility;
use App\Models\Medication;
use Tests\TestCase;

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
