<?php

namespace App\Services;

use App\Enums\MedicationScheduleStatus;
use App\Events\RecordModified;
use App\Exceptions\StockUnitChangeBlocked;
use App\Models\Medication;
use App\Models\MedicationSchedule;
use App\Models\Prescription;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Edits a medication and, when its status changes, reconciles today's doses of
 * its prescriptions: one transaction, medication lock first, then the
 * prescriptions (ascending id).
 */
class MedicationWriteService
{
    public function __construct(
        private readonly MedicationLockCoordinator $locks,
        private readonly MedicationScheduleGenerator $generator,
        private readonly MedicationStockService $stock,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     *
     * @throws StockUnitChangeBlocked
     */
    public function update(Medication $routeMedication, array $data, User $user): Medication
    {
        return $this->locks->withMedications([$routeMedication->id], function (Collection $medications) use ($routeMedication, $data, $user) {
            /** @var Medication $medication */
            $medication = $medications->get($routeMedication->id) ?? Medication::query()->whereKey($routeMedication->id)->firstOrFail();

            $data = $this->stock->validateAdjustment($medication, $data);

            if (array_key_exists('stock_unit', $data) && $data['stock_unit'] !== $medication->stock_unit) {
                $this->assertUnitCanChange($medication);
            }

            $this->stock->applyAdjustment($medication, $data, $user);

            if ($medication->wasChanged('status')) {
                // Lock order: medication (held) -> prescriptions by ascending id.
                Prescription::query()
                    ->where('medication_id', $medication->id)
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get();

                $this->generator->syncForMedication($medication, null, $user->id);
            }

            $medicationId = $medication->id;
            $userId = $user->id;

            DB::afterCommit(fn () => RecordModified::dispatch(
                Medication::class,
                $medicationId,
                null,
                $userId,
                'update'
            ));

            return $medication->load('storageLocation');
        });
    }

    /**
     * A quantity per dose only means something in the medication's stock unit,
     * so the unit is frozen while any non-deleted prescription, or any open
     * (pending/late) dose, of this medication carries one.
     */
    private function assertUnitCanChange(Medication $medication): void
    {
        $prescriptionsWithQuantity = Prescription::query()
            ->where('medication_id', $medication->id)
            ->whereNotNull('dose_quantity')
            ->exists();

        $openDosesWithQuantity = MedicationSchedule::query()
            ->where('medication_id', $medication->id)
            ->whereNotNull('dose_quantity')
            ->whereIn('status', [MedicationScheduleStatus::Pending->value, MedicationScheduleStatus::Late->value])
            ->exists();

        if ($prescriptionsWithQuantity || $openDosesWithQuantity) {
            throw new StockUnitChangeBlocked;
        }
    }
}
