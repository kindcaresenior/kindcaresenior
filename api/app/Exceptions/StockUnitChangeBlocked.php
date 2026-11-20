<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

class StockUnitChangeBlocked extends RuntimeException
{
    public function render(): JsonResponse
    {
        return response()->json([
            'message' => 'The given data was invalid.',
            'errors' => ['stock_unit' => ['The stock unit cannot change while prescriptions or open doses of this medication have a dose quantity.']],
        ], 422);
    }
}
