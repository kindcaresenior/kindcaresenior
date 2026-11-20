<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

class StockUnitChanged extends RuntimeException
{
    public function render(): JsonResponse
    {
        return response()->json(['message' => 'The stock unit changed. Reload the medication and review the quantity.'], 409);
    }
}
