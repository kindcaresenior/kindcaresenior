<?php

namespace App\Console\Commands;

use App\Http\Requests\Rules\VitalSignRules;
use App\Models\NursingNote;
use App\Services\LegacyVitalSignsImporter;
use Illuminate\Console\Command;
use Illuminate\Support\Collection;

class ImportLegacyVitalSigns extends Command
{
    protected $signature = 'vital-signs:import-legacy {--dry-run : Report what would be imported without writing} {--resident= : Only notes of this resident id}';

    protected $description = 'Import vital signs stored in the legacy [SINAIS_VITAIS] block of nursing notes.';

    public function handle(LegacyVitalSignsImporter $importer): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $counts = ['imported' => 0, 'skipped' => 0, 'failed' => 0];
        $skipReasons = [];
        $failures = [];
        $cmHg = 0;

        NursingNote::query()
            ->where('note', 'like', '%[SINAIS_VITAIS]%')
            ->whereDoesntHave('vitalSign', fn ($query) => $query->withTrashed())
            ->when($this->option('resident'), fn ($query, $id) => $query->where('resident_id', $id))
            ->chunkById(200, function (Collection $notes) use ($importer, $dryRun, &$counts, &$skipReasons, &$failures, &$cmHg) {
                foreach ($notes as $note) {
                    $result = $importer->importNote($note->id, $dryRun);
                    $counts[$result['status']]++;

                    if ($result['status'] === LegacyVitalSignsImporter::SKIPPED) {
                        $skipReasons[$result['reason']] = ($skipReasons[$result['reason']] ?? 0) + 1;
                    }
                    if ($result['status'] === LegacyVitalSignsImporter::FAILED) {
                        $failures[] = [
                            $note->id,
                            $note->resident_id,
                            implode(',', $result['errors']),
                            $this->rawValue($note->note),
                        ];
                        if ($this->looksLikeCmHg($result['values'])) {
                            $cmHg++;
                        }
                    }
                }
            });

        if ($failures !== []) {
            $this->table(['note_id', 'resident_id', 'reason', 'raw'], $failures);
        }

        $this->info(($dryRun ? '[dry-run] ' : '')."Imported: {$counts['imported']}, skipped: {$counts['skipped']}, failed: {$counts['failed']}.");
        foreach ($skipReasons as $reason => $count) {
            $this->line("  skipped {$reason}: {$count}");
        }
        $this->line("  failed with blood pressure that looks like cmHg (e.g. 12x8): {$cmHg}");

        return self::SUCCESS;
    }

    /**
     * @param  array<string, mixed>  $values
     */
    private function looksLikeCmHg(array $values): bool
    {
        return isset($values['systolic_pressure'], $values['diastolic_pressure'])
            && $values['systolic_pressure'] < VitalSignRules::SYSTOLIC_MIN
            && $values['diastolic_pressure'] < VitalSignRules::DIASTOLIC_MIN;
    }

    private function rawValue(string $note): string
    {
        preg_match('/\[SINAIS_VITAIS\](.*?)\[\/SINAIS_VITAIS\]/s', $note, $match);

        return trim(preg_replace('/\s*\R\s*/', ' | ', trim($match[1] ?? '')));
    }
}
