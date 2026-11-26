<?php

namespace Database\Seeders;

use App\Models\Facility;
use App\Models\StorageLocation;
use Illuminate\Database\Seeder;

class StorageLocationSeeder extends Seeder
{
    /**
     * Default storage locations for every facility.
     * The `code` values mirror the frontend's old hardcoded STORAGE_LOCATION_OPTIONS
     * for backward compatibility.
     */
    private const DEFAULTS = [
        [
            'name' => 'Armário A1',
            'code' => 'cabinet_a1',
            'description' => 'Medicamentos Orais & Gerais',
            'icon' => 'shelves',
        ],
        [
            'name' => 'Armário A3',
            'code' => 'cabinet_a3',
            'description' => 'Isentos & Analgésicos',
            'icon' => 'shelves',
        ],
        [
            'name' => 'Armário B2',
            'code' => 'cabinet_b2',
            'description' => 'Antimicrobianos',
            'icon' => 'shelves',
        ],
        [
            'name' => 'Geladeira / Câmara 01',
            'code' => 'fridge_01',
            'description' => 'Termolábeis 2-8°C',
            'icon' => 'kitchen',
        ],
        [
            'name' => 'Cofre A-02',
            'code' => 'safe_a02',
            'description' => 'Portaria 344 / Psicotrópicos',
            'icon' => 'vpn_key',
        ],
        [
            'name' => 'Farmácia Central - Almoxarifado Reserva',
            'code' => 'central',
            'description' => null,
            'icon' => 'local_pharmacy',
        ],
    ];

    public function run(): void
    {
        foreach (Facility::all() as $facility) {
            foreach (self::DEFAULTS as $data) {
                StorageLocation::updateOrCreate(
                    [
                        'facility_id' => $facility->id,
                        'code' => $data['code'],
                    ],
                    [
                        ...$data,
                        'is_active' => true,
                    ]
                );
            }
        }
    }
}
