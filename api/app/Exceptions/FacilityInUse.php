<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use RuntimeException;

class FacilityInUse extends RuntimeException
{
    public const CODE = 'FACILITY_IN_USE';

    public function __construct()
    {
        parent::__construct('The facility has active residents, employees or users and cannot be closed.');
    }

    public function render(): JsonResponse
    {
        return response()->json(['code' => self::CODE, 'message' => $this->getMessage()], 409);
    }
}
