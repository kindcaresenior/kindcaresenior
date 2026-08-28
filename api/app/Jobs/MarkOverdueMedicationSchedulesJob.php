<?php

namespace App\Jobs;

use App\Enums\MedicationScheduleStatus;
use App\Events\MedicationScheduleOverdue;
use App\Events\RecordModified;
use App\Models\MedicationSchedule;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class MarkOverdueMedicationSchedulesJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function handle(): void
    {
        $cutoff = now()->subMinutes(config('medications.late_tolerance_minutes'));

        MedicationSchedule::query()
            ->where('status', MedicationScheduleStatus::Pending)
            ->where('scheduled_at', '<=', $cutoff)
            ->with('resident')
            ->chunkById(100, function ($schedules): void {
                foreach ($schedules as $schedule) {
                    $schedule->update(['status' => MedicationScheduleStatus::Late]);

                    RecordModified::dispatch(
                        modelClass: MedicationSchedule::class,
                        modelId: $schedule->id,
                        residentId: $schedule->resident_id,
                        userId: null,
                        action: 'update',
                    );

                    MedicationScheduleOverdue::dispatch(
                        medicationScheduleId: $schedule->id,
                        residentId: $schedule->resident_id,
                        facilityId: $schedule->resident->facility_id,
                    );
                }
            });
    }
}
