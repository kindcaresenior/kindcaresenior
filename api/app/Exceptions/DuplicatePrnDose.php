<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

class DuplicatePrnDose extends RuntimeException
{
    public function render(): JsonResponse
    {
        return response()->json([
            'message' => 'A PRN dose for this prescription was already registered at this time.',
        ], 409);
    }
}
