<?php

namespace App\Exceptions;

use Carbon\CarbonInterface;
use Illuminate\Http\JsonResponse;
use RuntimeException;

/**
 * An open dose cannot be administered before its administration window opens.
 * The machine-readable fields let the client show the exact time without
 * parsing the (stable, English) message.
 */
class DoseTooEarly extends RuntimeException
{
    public const MESSAGE = 'This dose cannot be administered before its scheduled time.';

    public function __construct(
        private readonly CarbonInterface $scheduledAt,
        private readonly CarbonInterface $administrableAt,
        private readonly int $earlyMinutes,
    ) {
        parent::__construct(self::MESSAGE);
    }

    public function render(): JsonResponse
    {
        return response()->json([
            'message' => self::MESSAGE,
            'errors' => ['status' => [self::MESSAGE]],
            'code' => 'dose_too_early',
            'scheduled_at' => $this->scheduledAt->toISO8601String(),
            'administrable_at' => $this->administrableAt->toISO8601String(),
            'early_minutes' => $this->earlyMinutes,
        ], 422);
    }
}
