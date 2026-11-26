<?php

namespace Database\Seeders;

use App\Enums\Status;
use App\Models\EmployeePosition;
use Illuminate\Database\Seeder;

class EmployeePositionSeeder extends Seeder
{
    public function run(): void
    {
        $positions = [
            'Cuidador',
            'Enfermeiro',
            'Médico',
            'Fisioterapeuta',
            'Nutricionista',
            'Psicólogo',
        ];

        foreach ($positions as $name) {
            EmployeePosition::updateOrCreate(
                ['name' => $name],
                ['status' => Status::Active->value],
            );
        }
    }
}
