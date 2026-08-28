<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $driver = DB::getDriverName();

        if ($driver === 'mysql') {
            $this->convertMysql();
        } else {
            $this->convertSqlite();
        }
    }

    public function down(): void
    {
        $driver = DB::getDriverName();

        if ($driver === 'mysql') {
            $this->revertMysql();
        } else {
            $this->revertSqlite();
        }
    }

    private function convertMysql(): void
    {
        DB::statement('ALTER TABLE medications MODIFY form VARCHAR(191) NOT NULL');
        DB::statement("UPDATE medications SET form = 'injectable' WHERE form = 'injetável'");
        DB::statement("UPDATE medications SET form = 'topical' WHERE form = 'tópico'");
        DB::statement("UPDATE medications SET form = 'other' WHERE form = 'outro'");
        DB::statement("ALTER TABLE medications MODIFY form ENUM('oral','injectable','topical','other') NOT NULL");

        DB::statement("ALTER TABLE medications MODIFY status VARCHAR(191) NOT NULL DEFAULT 'ativo'");
        DB::statement("UPDATE medications SET status = 'active' WHERE status = 'ativo'");
        DB::statement("UPDATE medications SET status = 'discontinued' WHERE status = 'descontinuado'");
        DB::statement("ALTER TABLE medications MODIFY status ENUM('active','discontinued') NOT NULL DEFAULT 'active'");

        DB::statement('ALTER TABLE nursing_notes MODIFY shift VARCHAR(191) NOT NULL');
        DB::statement("UPDATE nursing_notes SET shift = 'morning' WHERE shift = 'manhã'");
        DB::statement("UPDATE nursing_notes SET shift = 'afternoon' WHERE shift = 'tarde'");
        DB::statement("UPDATE nursing_notes SET shift = 'night' WHERE shift = 'noite'");
        DB::statement("ALTER TABLE nursing_notes MODIFY shift ENUM('morning','afternoon','night') NOT NULL");

        DB::statement('ALTER TABLE allergy_resident MODIFY severity VARCHAR(191) NOT NULL');
        DB::statement("UPDATE allergy_resident SET severity = 'mild' WHERE severity = 'leve'");
        DB::statement("UPDATE allergy_resident SET severity = 'moderate' WHERE severity = 'moderada'");
        DB::statement("UPDATE allergy_resident SET severity = 'severe' WHERE severity = 'grave'");
        DB::statement("ALTER TABLE allergy_resident MODIFY severity ENUM('mild','moderate','severe') NOT NULL");

        DB::statement("ALTER TABLE health_records MODIFY status VARCHAR(191) NOT NULL DEFAULT 'ativo'");
        DB::statement("UPDATE health_records SET status = 'active' WHERE status = 'ativo'");
        DB::statement("UPDATE health_records SET status = 'resolved' WHERE status = 'resolvido'");
        DB::statement("UPDATE health_records SET status = 'in_monitoring' WHERE status = 'em acompanhamento'");
        DB::statement("ALTER TABLE health_records MODIFY status ENUM('active','resolved','in_monitoring') NOT NULL DEFAULT 'active'");
    }

    private function convertSqlite(): void
    {
        $this->rebuildColumn('medications', 'form', ['injetável' => 'injectable', 'tópico' => 'topical', 'outro' => 'other']);
        $this->rebuildColumn('medications', 'status', ['ativo' => 'active', 'descontinuado' => 'discontinued']);
        $this->rebuildColumn('nursing_notes', 'shift', ['manhã' => 'morning', 'tarde' => 'afternoon', 'noite' => 'night']);
        $this->rebuildColumn('allergy_resident', 'severity', ['leve' => 'mild', 'moderada' => 'moderate', 'grave' => 'severe']);
        $this->rebuildColumn('health_records', 'status', ['ativo' => 'active', 'resolvido' => 'resolved', 'em acompanhamento' => 'in_monitoring']);
    }

    private function rebuildColumn(string $table, string $column, array $map): void
    {
        $tmp = $column.'_new';

        DB::statement("ALTER TABLE {$table} ADD COLUMN {$tmp} TEXT");
        DB::statement("UPDATE {$table} SET {$tmp} = {$column}");

        foreach ($map as $from => $to) {
            DB::statement("UPDATE {$table} SET {$tmp} = ? WHERE {$tmp} = ?", [$to, $from]);
        }

        DB::statement("ALTER TABLE {$table} DROP COLUMN {$column}");
        DB::statement("ALTER TABLE {$table} RENAME COLUMN {$tmp} TO {$column}");
    }

    private function revertMysql(): void
    {
        DB::statement('ALTER TABLE medications MODIFY form VARCHAR(191) NOT NULL');
        DB::statement("UPDATE medications SET form = 'injetável' WHERE form = 'injectable'");
        DB::statement("UPDATE medications SET form = 'tópico' WHERE form = 'topical'");
        DB::statement("UPDATE medications SET form = 'outro' WHERE form = 'other'");
        DB::statement("ALTER TABLE medications MODIFY form ENUM('oral','injetável','tópico','outro') NOT NULL");

        DB::statement("ALTER TABLE medications MODIFY status VARCHAR(191) NOT NULL DEFAULT 'active'");
        DB::statement("UPDATE medications SET status = 'ativo' WHERE status = 'active'");
        DB::statement("UPDATE medications SET status = 'descontinuado' WHERE status = 'discontinued'");
        DB::statement("ALTER TABLE medications MODIFY status ENUM('ativo','descontinuado') NOT NULL DEFAULT 'ativo'");

        DB::statement('ALTER TABLE nursing_notes MODIFY shift VARCHAR(191) NOT NULL');
        DB::statement("UPDATE nursing_notes SET shift = 'manhã' WHERE shift = 'morning'");
        DB::statement("UPDATE nursing_notes SET shift = 'tarde' WHERE shift = 'afternoon'");
        DB::statement("UPDATE nursing_notes SET shift = 'noite' WHERE shift = 'night'");
        DB::statement("ALTER TABLE nursing_notes MODIFY shift ENUM('manhã','tarde','noite') NOT NULL");

        DB::statement('ALTER TABLE allergy_resident MODIFY severity VARCHAR(191) NOT NULL');
        DB::statement("UPDATE allergy_resident SET severity = 'leve' WHERE severity = 'mild'");
        DB::statement("UPDATE allergy_resident SET severity = 'moderada' WHERE severity = 'moderate'");
        DB::statement("UPDATE allergy_resident SET severity = 'grave' WHERE severity = 'severe'");
        DB::statement("ALTER TABLE allergy_resident MODIFY severity ENUM('leve','moderada','grave') NOT NULL");

        DB::statement("ALTER TABLE health_records MODIFY status VARCHAR(191) NOT NULL DEFAULT 'active'");
        DB::statement("UPDATE health_records SET status = 'ativo' WHERE status = 'active'");
        DB::statement("UPDATE health_records SET status = 'resolvido' WHERE status = 'resolved'");
        DB::statement("UPDATE health_records SET status = 'em acompanhamento' WHERE status = 'in_monitoring'");
        DB::statement("ALTER TABLE health_records MODIFY status ENUM('ativo','resolvido','em acompanhamento') NOT NULL DEFAULT 'ativo'");
    }

    private function revertSqlite(): void
    {
        $this->rebuildColumn('medications', 'form', ['injectable' => 'injetável', 'topical' => 'tópico', 'other' => 'outro']);
        $this->rebuildColumn('medications', 'status', ['active' => 'ativo', 'discontinued' => 'descontinuado']);
        $this->rebuildColumn('nursing_notes', 'shift', ['morning' => 'manhã', 'afternoon' => 'tarde', 'night' => 'noite']);
        $this->rebuildColumn('allergy_resident', 'severity', ['mild' => 'leve', 'moderate' => 'moderada', 'severe' => 'grave']);
        $this->rebuildColumn('health_records', 'status', ['active' => 'ativo', 'resolved' => 'resolvido', 'in_monitoring' => 'em acompanhamento']);
    }
};
