<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

class PrnNotAllowed extends RuntimeException
{
    public function render(): JsonResponse
    {
        return response()->json(['message' => 'PRN administration is only allowed for active SOS prescriptions.'], 422);
    }
}
