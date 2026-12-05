<?php

namespace App\Exceptions;

use Exception;
use Illuminate\Http\JsonResponse;

/**
 * Every refusal has the same message. Only $challengeEnded tells whether the
 * same challenge still accepts another code, never why it ended.
 */
class LoginCodeRejected extends Exception
{
    public function __construct(private readonly bool $challengeEnded)
    {
        parent::__construct('The login code is invalid or has expired.');
    }

    public function render(): JsonResponse
    {
        return response()->json([
            'message' => $this->getMessage(),
            'errors' => ['code' => [$this->getMessage()]],
            'challenge_ended' => $this->challengeEnded,
        ], 422);
    }
}
