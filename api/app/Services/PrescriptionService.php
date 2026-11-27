<?php

namespace App\Services;

use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use App\Models\PrescribedMealItem;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PrescriptionService
{
    /**
     * @param  array{is_active?: false, notes?: string|null}  $data
     */
    public function updatePrescription(NutritionalPrescription $prescription, array $data): NutritionalPrescription
    {
        $changes = Arr::only($data, ['notes']);

        if (($data['is_active'] ?? null) === false) {
            if (! $prescription->is_active) {
                throw ValidationException::withMessages([
                    'is_active' => 'This dietary prescription is already closed.',
                ]);
            }

            $changes += $this->closingAttributes($prescription);
        }

        $prescription->update($changes);

        return $prescription;
    }

    /**
     * Attributes that close a prescription. One that has started ends now.
     * One that has not started ends at the first instant of its start date in
     * the system time zone (zero-length validity), so no instant of that day
     * ever falls inside it.
     *
     * @return array{is_active: false, valid_until: CarbonInterface}
     */
    public function closingAttributes(NutritionalPrescription $prescription): array
    {
        $zone = app(SystemSettingsService::class)->timezone();
        $now = now();

        // `valid_from` is a date stored at 00:00 UTC: compare dates in the
        // system time zone, never the stored instant against now().
        $startDate = $prescription->valid_from->copy()->utc()->toDateString();
        $started = $startDate <= $now->copy()->setTimezone($zone)->toDateString();

        return [
            'is_active' => false,
            'valid_until' => $started ? $now : Carbon::parse($startDate, $zone)->startOfDay()->utc(),
        ];
    }

    public function createPrescription(array $data, User $dietitian): NutritionalPrescription
    {
        return DB::transaction(function () use ($data, $dietitian) {
            $activePrescription = NutritionalPrescription::where('resident_id', $data['resident_id'])
                ->where('is_active', true)
                ->lockForUpdate()
                ->first();

            if ($activePrescription) {
                $activePrescription->update($this->closingAttributes($activePrescription));
            }

            $prescription = NutritionalPrescription::create([
                ...Arr::only($data, [
                    'resident_id',
                    'diet_type',
                    'route',
                    'thickening_level',
                    'caloric_target_kcal',
                    'hydration_target_ml',
                    'notes',
                ]),
                'valid_from' => Carbon::parse($data['valid_from'], 'UTC')->startOfDay(),
                'facility_id' => $dietitian->facility_id,
                'dietitian_id' => $dietitian->id,
                'is_active' => true,
            ]);

            if (isset($data['meals']) && is_array($data['meals'])) {
                foreach ($data['meals'] as $mealData) {
                    $prescribedMeal = PrescribedMeal::create([
                        'nutritional_prescription_id' => $prescription->id,
                        'meal_type' => $mealData['meal_type'],
                        'scheduled_time' => $mealData['scheduled_time'],
                        'caregiver_instructions' => $mealData['caregiver_instructions'] ?? null,
                    ]);

                    if (isset($mealData['items']) && is_array($mealData['items'])) {
                        foreach ($mealData['items'] as $itemData) {
                            PrescribedMealItem::create([
                                'prescribed_meal_id' => $prescribedMeal->id,
                                'item_description' => $itemData['item_description'],
                                'preparation_notes' => $itemData['preparation_notes'] ?? null,
                                'is_substitution' => $itemData['is_substitution'] ?? false,
                            ]);
                        }
                    }
                }
            }

            return $prescription->refresh();
        });
    }
}
