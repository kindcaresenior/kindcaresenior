<?php

use App\Enums\ResidentStatus;
use App\Models\Facility;
use App\Models\Resident;
use Illuminate\Database\QueryException;

beforeEach(function () {
    Facility::factory()->create();
});

it('cria um residente válido', function () {
    $facility = Facility::factory()->create();
    $resident = Resident::factory()->create(['facility_id' => $facility->id]);

    expect($resident->id)->not()->toBeNull();
    expect($resident->name)->not()->toBeNull();
    expect($resident->cpf)->not()->toBeNull();
    expect($resident->status)->toBe(ResidentStatus::Active);
    expect($resident->facility_id)->toBe($facility->id);
});

it('residente está vinculado à facility correta', function () {
    $facility = Facility::factory()->create();
    $resident = Resident::factory()->create(['facility_id' => $facility->id]);

    expect($resident->facility)->not()->toBeNull();
    expect($resident->facility->id)->toBe($facility->id);
});

it('rejeita CPF duplicado no banco', function () {
    Resident::factory()->create(['cpf' => '123.456.789-00']);

    $resident = Resident::factory()->make(['cpf' => '123.456.789-00']);

    // Tentar salvar deve causar violação de constraint única
    $saved = false;

    try {
        $resident->save();
    } catch (QueryException $e) {
        $saved = true;
    }

    expect($saved)->toBeTrue();
});

it('soft delete funciona - registro continua no banco', function () {
    $resident = Resident::factory()->create();

    $resident->delete();

    expect(Resident::find($resident->id))->toBeNull();
    expect(Resident::withTrashed()->find($resident->id))->not()->toBeNull();
    expect(Resident::withTrashed()->find($resident->id)->deleted_at)->not()->toBeNull();
    expect(Resident::all()->count())->toBe(0);
});

it('cria residente sem photo_url persiste como null', function () {
    $resident = Resident::factory()->create();

    expect($resident->photo_url)->toBeNull();
});

it('cria residente com photo_url explícita persiste corretamente', function () {
    $resident = Resident::factory()->create(['photo_url' => 'https://example.com/photos/foto.jpg']);

    expect($resident->photo_url)->toBe('https://example.com/photos/foto.jpg');
});
