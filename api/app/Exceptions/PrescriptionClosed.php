<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/** A closed prescription is final, like a cancelled dose (TASK-770). */
class PrescriptionClosed extends RuntimeException
{
    public const CODE = 'PRESCRIPTION_CLOSED';

    public function __construct()
    {
        parent::__construct('A closed prescription cannot be reopened. Register a new one.');
    }

    public function render(): JsonResponse
    {
        return response()->json(['code' => self::CODE, 'message' => $this->getMessage()], 409);
    }
}
