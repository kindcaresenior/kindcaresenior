<?php

namespace App\Jobs;

use App\Enums\MedicationScheduleStatus;
use App\Events\MedicationScheduleOverdue;
use App\Events\RecordModified;
use App\Models\MedicationSchedule;
use App\Services\SystemSettingsService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class MarkOverdueMedicationSchedulesJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function handle(): void
    {
        $cutoff = now()->subMinutes(app(SystemSettingsService::class)->all()['medication_late_minutes']);

        MedicationSchedule::query()
            ->where('status', MedicationScheduleStatus::Pending)
            ->where('scheduled_at', '<=', $cutoff)
            ->with('resident')
            ->chunkById(100, function ($schedules): void {
                foreach ($schedules as $schedule) {
                    // A schedule whose resident was removed cannot be
                    // processed: the facility is derived from the resident.
                    // Skip it (and warn) instead of crashing the whole job.
                    if ($schedule->resident === null) {
                        Log::warning('Skipped orphaned medication schedule in overdue job', [
                            'schedule_id' => $schedule->id,
                            'resident_id' => $schedule->resident_id,
                        ]);

                        continue;
                    }

                    $this->markLate($schedule);
                }
            });
    }

    /**
     * Move a dose from pending to late with ONE conditional UPDATE. The model
     * may be stale: if the dose was administered (or cancelled) after it was
     * read, the status guard makes this a no-op and nothing is dispatched.
     *
     * @return bool Whether the dose was actually marked late.
     */
    public function markLate(MedicationSchedule $schedule): bool
    {
        $affected = MedicationSchedule::query()
            ->whereKey($schedule->id)
            ->where('status', MedicationScheduleStatus::Pending->value)
            ->update(['status' => MedicationScheduleStatus::Late->value]);

        if ($affected !== 1) {
            return false;
        }

        $scheduleId = $schedule->id;
        $residentId = $schedule->resident_id;
        $facilityId = $schedule->resident->facility_id;

        DB::afterCommit(function () use ($scheduleId, $residentId, $facilityId): void {
            RecordModified::dispatch(
                modelClass: MedicationSchedule::class,
                modelId: $scheduleId,
                residentId: $residentId,
                userId: null,
                action: 'update',
            );

            MedicationScheduleOverdue::dispatch(
                medicationScheduleId: $scheduleId,
                residentId: $residentId,
                facilityId: $facilityId,
            );
        });

        return true;
    }
}
