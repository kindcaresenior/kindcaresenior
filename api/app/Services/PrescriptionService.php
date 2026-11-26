<?php

namespace App\Services;

use App\Models\NutritionalPrescription;
use App\Models\PrescribedMeal;
use App\Models\PrescribedMealItem;
use App\Models\User;
use Illuminate\Support\Arr;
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

            $now = now();
            $changes['is_active'] = false;
            $changes['valid_until'] = $prescription->valid_from->gt($now)
                ? $prescription->valid_from
                : $now;
        }

        $prescription->update($changes);

        return $prescription;
    }

    public function createPrescription(array $data, User $dietitian): NutritionalPrescription
    {
        return DB::transaction(function () use ($data, $dietitian) {
            $activePrescription = NutritionalPrescription::where('resident_id', $data['resident_id'])
                ->where('is_active', true)
                ->lockForUpdate()
                ->first();

            if ($activePrescription) {
                $activePrescription->update([
                    'is_active' => false,
                    'valid_until' => now(),
                ]);
            }

            $validated = array_merge([
                'facility_id' => $dietitian->facility_id,
                'dietitian_id' => $dietitian->id,
                'valid_from' => $data['valid_from'] ?? now(),
                'is_active' => true,
            ], Arr::except($data, 'meals'));

            $prescription = NutritionalPrescription::create($validated);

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
