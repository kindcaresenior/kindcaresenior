<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

class MedicationNotEligible extends RuntimeException
{
    public function render(): JsonResponse
    {
        return response()->json([
            'message' => 'The given data was invalid.',
            'errors' => ['medication_id' => ['The medication must be active and belong to the same facility as the resident.']],
        ], 422);
    }
}
