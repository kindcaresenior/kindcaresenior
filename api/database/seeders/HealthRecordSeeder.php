<?php

namespace Database\Seeders;

use App\Enums\HealthRecordStatus;
use App\Models\HealthRecord;
use App\Models\Resident;
use App\Models\User;
use Illuminate\Database\Seeder;

class HealthRecordSeeder extends Seeder
{
    public function run(): void
    {
        $conditions = [
            'Hipertensão',
            'Diabetes tipo 2',
            'Asma',
            'Artrite',
            'Obesidade',
            'Doença Cardíaca',
            'Artrite Reumatoide',
            'DPOC',
        ];

        $authorId = User::first()?->id ?? 1;
        $activeResidents = Resident::where('status', 'active')->get();

        foreach ($activeResidents as $resident) {
            $recordCount = rand(1, 3);
            
            for ($i = 0; $i < $recordCount; $i++) {
                HealthRecord::create([
                    'resident_id' => $resident->id,
                    'author_id' => $authorId,
                    'condition' => $conditions[array_rand($conditions)],
                    'description' => fake()->sentence(),
                    'diagnosed_at' => fake()->dateTimeBetween('-3 years', 'now')->format('Y-m-d'),
                    'status' => HealthRecordStatus::Ativo->value,
                ]);
            }
        }
    }
}