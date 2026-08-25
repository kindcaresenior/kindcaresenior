<?php

namespace Database\Seeders;

use App\Models\Allergy;
use Illuminate\Database\Seeder;

class AllergySeeder extends Seeder
{
    public function run(): void
    {
        $allergies = [
            ['name' => 'Dipirona', 'category' => 'medicamento'],
            ['name' => 'Penicilina', 'category' => 'medicamento'],
            ['name' => 'Amendoim', 'category' => 'alimento'],
            ['name' => 'Látex', 'category' => 'outro'],
            ['name' => 'Frutos do mar', 'category' => 'alimento'],
            ['name' => 'Aspirina', 'category' => 'medicamento'],
            ['name' => 'Glúten', 'category' => 'alimento'],
            ['name' => 'Lactose', 'category' => 'alimento'],
            ['name' => 'Polen', 'category' => 'outro'],
            ['name' => 'Picada de inseto', 'category' => 'outro'],
            ['name' => 'Iodo', 'category' => 'medicamento'],
            ['name' => 'Sulfa', 'category' => 'medicamento'],
        ];

        foreach ($allergies as $allergy) {
            Allergy::firstOrCreate(['name' => $allergy['name']], $allergy);
        }
    }
}
