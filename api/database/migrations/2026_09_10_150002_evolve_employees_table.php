<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            $table->foreignId('user_id')
                ->nullable()
                ->after('facility_id')
                ->constrained('users')
                ->nullOnDelete();
            $table->string('cpf')
                ->nullable()
                ->unique()
                ->after('email');
            $table->date('admission_date')
                ->nullable()
                ->after('birth_date');
            $table->foreignId('position_id')
                ->nullable()
                ->after('role')
                ->constrained('employee_positions')
                ->nullOnDelete();
            $table->foreignId('wing_id')
                ->nullable()
                ->after('registry')
                ->constrained('wings')
                ->nullOnDelete();
        });

        // Backfill position_id from the legacy role enum so existing
        // employee records keep a meaningful position.
        $positions = [
            'caregiver' => 'Cuidador',
            'nurse' => 'Enfermeiro',
        ];

        foreach ($positions as $legacyRole => $name) {
            $positionId = DB::table('employee_positions')
                ->where('name', $name)
                ->value('id');

            if ($positionId === null) {
                $positionId = DB::table('employee_positions')->insertGetId([
                    'name' => $name,
                    'description' => null,
                    'status' => 'active',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            DB::table('employees')
                ->where('role', $legacyRole)
                ->whereNull('position_id')
                ->update(['position_id' => $positionId]);
        }

        Schema::table('employees', function (Blueprint $table) {
            $table->dropColumn(['role', 'wing']);
        });
    }

    public function down(): void
    {
        Schema::table('employees', function (Blueprint $table) {
            $table->enum('role', ['admin', 'nurse', 'caregiver', 'familiar'])->default('caregiver');
            $table->string('wing')->nullable();
        });

        Schema::table('employees', function (Blueprint $table) {
            $table->dropForeign(['user_id']);
            $table->dropForeign(['position_id']);
            $table->dropForeign(['wing_id']);
            $table->dropUnique('employees_cpf_unique');
            $table->dropColumn(['user_id', 'position_id', 'wing_id', 'admission_date', 'cpf']);
        });
    }
};
