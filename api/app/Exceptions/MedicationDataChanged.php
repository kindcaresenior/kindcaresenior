<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

class MedicationDataChanged extends RuntimeException
{
    public function render(): JsonResponse
    {
        return response()->json(['message' => 'The medication data changed. Reload and try again.'], 409);
    }
}
