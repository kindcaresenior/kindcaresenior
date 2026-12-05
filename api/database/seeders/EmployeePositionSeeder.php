<?php

namespace Database\Seeders;

use App\Enums\EmployeePositionCode;
use App\Enums\Status;
use App\Models\EmployeePosition;
use Illuminate\Database\Seeder;

class EmployeePositionSeeder extends Seeder
{
    public function run(): void
    {
        $positions = [
            'Cuidador' => EmployeePositionCode::Caregiver,
            'Enfermeiro' => EmployeePositionCode::Nurse,
            'Médico' => EmployeePositionCode::Doctor,
            'Fisioterapeuta' => EmployeePositionCode::Physiotherapist,
            'Nutricionista' => EmployeePositionCode::Nutritionist,
            'Psicólogo' => EmployeePositionCode::Psychologist,
        ];

        foreach ($positions as $name => $code) {
            EmployeePosition::updateOrCreate(
                ['name' => $name],
                ['code' => $code->value, 'status' => Status::Active->value],
            );
        }
    }
}
