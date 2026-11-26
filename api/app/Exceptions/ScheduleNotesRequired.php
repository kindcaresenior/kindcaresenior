<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

class ScheduleNotesRequired extends RuntimeException
{
    public function render(): JsonResponse
    {
        return response()->json([
            'message' => 'The given data was invalid.',
            'errors' => ['notes' => ['The notes field is required when status is cancelled.']],
        ], 422);
    }
}
