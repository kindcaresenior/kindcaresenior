<?php

namespace Database\Seeders;

use App\Models\Allergy;
use Illuminate\Database\Seeder;

class AllergySeeder extends Seeder
{
    public function run(): void
    {
        $allergies = [
            ['name' => 'Dipirona', 'category' => 'medication'],
            ['name' => 'Penicilina', 'category' => 'medication'],
            ['name' => 'Amendoim', 'category' => 'food'],
            ['name' => 'Látex', 'category' => 'other'],
            ['name' => 'Frutos do mar', 'category' => 'food'],
            ['name' => 'Aspirina', 'category' => 'medication'],
            ['name' => 'Glúten', 'category' => 'food'],
            ['name' => 'Lactose', 'category' => 'food'],
            ['name' => 'Polen', 'category' => 'other'],
            ['name' => 'Picada de inseto', 'category' => 'other'],
            ['name' => 'Iodo', 'category' => 'medication'],
            ['name' => 'Sulfa', 'category' => 'medication'],
        ];

        foreach ($allergies as $allergy) {
            Allergy::firstOrCreate(['name' => $allergy['name']], $allergy);
        }
    }
}
