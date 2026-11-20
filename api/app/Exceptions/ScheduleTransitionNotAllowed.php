<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

class ScheduleTransitionNotAllowed extends RuntimeException
{
    public function render(): JsonResponse
    {
        return response()->json([
            'message' => 'The given data was invalid.',
            'errors' => ['status' => ['This status change is not allowed for the current schedule status.']],
        ], 422);
    }
}
