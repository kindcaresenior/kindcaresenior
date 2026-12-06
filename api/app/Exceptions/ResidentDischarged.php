<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/** A resident who left receives no new or reactivated prescription (TASK-770). */
class ResidentDischarged extends RuntimeException
{
    public const CODE = 'RESIDENT_DISCHARGED';

    public function __construct()
    {
        parent::__construct('The resident has left the facility. Prescriptions cannot be created or reactivated.');
    }

    public function render(): JsonResponse
    {
        return response()->json(['code' => self::CODE, 'message' => $this->getMessage()], 409);
    }
}
