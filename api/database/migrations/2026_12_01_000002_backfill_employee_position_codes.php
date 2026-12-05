<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

return new class extends Migration
{
    // Names created by the original EmployeePositionSeeder, normalized.
    private const CODES = [
        'cuidador' => 'caregiver',
        'enfermeiro' => 'nurse',
        'medico' => 'doctor',
        'fisioterapeuta' => 'physiotherapist',
        'nutricionista' => 'nutritionist',
        'psicologo' => 'psychologist',
    ];

    public function up(): void
    {
        // Compared in PHP so the result does not depend on the database collation.
        DB::table('employee_positions')->whereNull('code')->orderBy('id')
            ->get(['id', 'name'])
            ->each(function ($position) {
                $code = self::CODES[Str::lower(Str::ascii(trim($position->name)))] ?? null;

                if ($code !== null) {
                    DB::table('employee_positions')->where('id', $position->id)->update(['code' => $code]);
                }
            });
    }

    public function down(): void
    {
        // The column is dropped by the previous migration.
    }
};
