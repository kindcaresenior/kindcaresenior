<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

class DoseQuantityReviewRequired extends RuntimeException
{
    public function render(): JsonResponse
    {
        return response()->json([
            'message' => 'The given data was invalid.',
            'errors' => ['dose_quantity' => ['The dose quantity must be reviewed when the medication changes.']],
        ], 422);
    }
}
