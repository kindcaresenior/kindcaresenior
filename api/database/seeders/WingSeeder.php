<?php

namespace Database\Seeders;

use App\Enums\Status;
use App\Enums\WingType;
use App\Models\Facility;
use App\Models\Wing;
use Illuminate\Database\Seeder;

class WingSeeder extends Seeder
{
    private const DEFAULTS = [
        [
            'name' => 'Ala A - Cuidados Especiais',
            'description' => 'Cuidados especiais para residentes com maior necessidade assistencial.',
            'floor' => 'Térreo',
            'type' => WingType::Wing,
        ],
        [
            'name' => 'Ala B - Leve Dependência',
            'description' => null,
            'floor' => 'Piso 1',
            'type' => WingType::Wing,
        ],
        [
            'name' => 'Ala C - Memória & Alzheimer',
            'description' => null,
            'floor' => null,
            'type' => WingType::Wing,
        ],
        [
            'name' => 'Posto de Enfermagem Central',
            'description' => null,
            'floor' => null,
            'type' => WingType::CareStation,
        ],
        [
            'name' => 'Centro de Fisioterapia & Reabilitação',
            'description' => null,
            'floor' => null,
            'type' => WingType::CareStation,
        ],
    ];

    public function run(): void
    {
        foreach (Facility::all() as $facility) {
            foreach (self::DEFAULTS as $data) {
                Wing::updateOrCreate(
                    ['facility_id' => $facility->id, 'name' => $data['name']],
                    [
                        ...$data,
                        'status' => Status::Active->value,
                    ],
                );
            }
        }
    }
}
