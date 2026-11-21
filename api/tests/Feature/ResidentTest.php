<?php

use App\Enums\ResidentStatus;
use App\Models\Facility;
use App\Models\Resident;
use Illuminate\Database\QueryException;

beforeEach(function () {
    Facility::factory()->create();
});

it('creates a valid resident', function () {
    $facility = Facility::factory()->create();
    $resident = Resident::factory()->create(['facility_id' => $facility->id]);

    expect($resident->id)->not()->toBeNull();
    expect($resident->name)->not()->toBeNull();
    expect($resident->cpf)->not()->toBeNull();
    expect($resident->status)->toBe(ResidentStatus::Active);
    expect($resident->facility_id)->toBe($facility->id);
});

it('associates the resident with the correct facility', function () {
    $facility = Facility::factory()->create();
    $resident = Resident::factory()->create(['facility_id' => $facility->id]);

    expect($resident->facility)->not()->toBeNull();
    expect($resident->facility->id)->toBe($facility->id);
});

it('rejects a duplicate CPF in the database', function () {
    Resident::factory()->create(['cpf' => '123.456.789-00']);

    $resident = Resident::factory()->make(['cpf' => '123.456.789-00']);

    // Saving the duplicate must violate the unique constraint.
    $saved = false;

    try {
        $resident->save();
    } catch (QueryException $e) {
        $saved = true;
    }

    expect($saved)->toBeTrue();
});

it('keeps the record in the database after soft deletion', function () {
    $resident = Resident::factory()->create();

    $resident->delete();

    expect(Resident::find($resident->id))->toBeNull();
    expect(Resident::withTrashed()->find($resident->id))->not()->toBeNull();
    expect(Resident::withTrashed()->find($resident->id)->deleted_at)->not()->toBeNull();
    expect(Resident::all()->count())->toBe(0);
});

it('persists a null photo_url when creating a resident without one', function () {
    $resident = Resident::factory()->create();

    expect($resident->photo_url)->toBeNull();
});

it('persists an explicit photo_url when creating a resident', function () {
    $resident = Resident::factory()->create(['photo_url' => 'foto.jpg']);

    expect($resident->photo_url)->toBe('foto.jpg');
});
